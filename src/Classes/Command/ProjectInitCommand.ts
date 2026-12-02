import {forEach} from '../Core/Utils/ForEachHelper';
/*
 * Copyright 2020 LABOR.digital
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * Last modified: 2020.07.09 at 18:26
 */

import { isArray, isEmpty, isObject as isPlainObject, isString } from 'radashi';
import {PlainObject} from '../Core/Utils/ForEachHelper';

import chalk from 'chalk';
import {Command} from 'commander';
import * as fs from 'fs';
import * as os from 'os';
import {globSync} from 'glob';
import inquirer from 'inquirer';
import * as path from 'path';
import {Git} from '../Api/Git';
import {AppContext} from '../Core/AppContext';
import {Bugfixes} from '../Core/Bugfixes';
import {UserError} from '../Core/Error/UserError';
import {ProjectNameInputWizard} from '../Core/Ui/ProjectNameInputWizard';

interface BoilerplateDefinition
{
    name: string,
    path: string,
    replaceProjectNameIn?: Array<string>
}

export class ProjectInitCommand
{
    /**
     * Named values of --base; any other value is used as a git url or local path
     */
    protected static readonly BASES: Record<string, string> = {
        v2: 'https://github.com/labor-digital/docker-base-images-v2.git',
        v3: 'https://github.com/labor-digital/docker-base-images-v3.git'
    };
    
    public execute(cmd: Command, context: AppContext): Promise<void>
    {
        
        // Prepare git
        const git = new Git(context);
        if (!git.isInstalled()) {
            return Promise.reject(new UserError('You have to have git installed to run this command!'));
        }
        
        // Prepare values
        let target = context.cwd.replace(/[\\\/]+$/, '');
        const base: string | undefined = cmd.opts().base;
        const repository = base ? (ProjectInitCommand.BASES[base] ?? base) : context.config.get('projectInit.boilerplateRepository');
        // Cloned outside the target directory, so a wrong repository fails before the target is flushed
        const checkoutTarget = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-init-'));
        const removeCheckout = () => fs.rmSync(checkoutTarget, {recursive: true, force: true});
        let boilerplates: Map<string, BoilerplateDefinition>;
        let projectName: string | null = null;
        let projectShortName: string | null = null;
        let boilerplate: BoilerplateDefinition | null = null;
        
        // Clone the repository
        return new Promise<void>(resolve => {
            console.log('Cloning the repository: ' + repository);
            try {
                git.clone(repository, checkoutTarget);
            } catch (e) {
                throw new UserError('Could not clone ' + repository + ' (see the git output above)');
            }
            console.log('Cloning done.');
            resolve();
        })
            // Find boilerplates
            .then(() => {
                boilerplates = ProjectInitCommand.findBoilerplates(checkoutTarget);
                if (boilerplates.size === 0) {
                    throw new UserError('There are no boilerplates in ' + repository);
                }
            })
            // Check if the directory is empty
            .then(() => new Promise(resolve => {
            if (fs.readdirSync(target).length !== 0) {
                if (cmd.opts().force) {
                    console.log('Flushing the contents of the target directory...');
                    fs.rmSync(target, { recursive: true, force: true });
                    return resolve(true);
                }
                
                inquirer.prompt({
                    name: 'flushDirectory',
                    type: 'confirm',
                    message: 'The target directory: "' + target +
                             '" is not empty! **This operation will delete everything in your ' +
                             'directory!** Do you really want to proceed?'
                }).then((answers) => {
                    Bugfixes.inquirerChildProcessReadLineFix();
                    if (!answers.flushDirectory) {
                        return resolve(false);
                    }
                    console.log('Flushing the contents of the target directory...');
                    fs.rmSync(target, { recursive: true, force: true });
                    resolve(true);
                });
            } else {
                resolve(true);
            }
        }))
            
            // Create an app directory and go there
            .then(execute => {
                if (!execute) {
                    return Promise.reject(false);
                }
                target = path.join(target, 'app');
                fs.mkdirSync(target, { recursive: true });
                process.chdir(target);
            })
            
            // Ask for the project name
            .then(() => {
                return ProjectNameInputWizard.run(
                                                 'Your new project needs a name, we use as "COMPOSE_PROJECT_NAME". ' +
                                                 'Define the name of the project based on the following options:', context, cmd.opts().name)
                                             .then(name => {
                                                 projectName = name;
                                                 projectShortName = projectName
                                                     .trim()
                                                     .split('-')
                                                     .map(v => v.replace(/_/, '').trim().substring(0, 3))
                                                     .join('_')
                                                     .toLowerCase();
                                             });
            })
            // Ask the user for the boilerplate to use
            .then(() => {
                if (cmd.opts().boilerplate) {
                    let found = false;
                    for (const bp of boilerplates.values()) {
                        if (bp.name === cmd.opts().boilerplate) {
                            boilerplate = bp;
                            found = true;
                            break;
                        }
                    }
                    
                    if (found) {
                        return Promise.resolve();
                    }
                    
                    console.log(chalk.yellow('Could not find boilerplate with name: "' + cmd.opts().boilerplate + '". Falling back to selection.'));
                }
                
                return inquirer.prompt([
                        {
                            name: 'boilerplate',
                            type: 'select',
                            message: 'Which template (Branch) should I use to create your project with?',
                            when: () => boilerplates.size > 1,
                            choices: () => {
                                const choices: Array<PlainObject> = [];
                                for (const boilerplate of boilerplates.values()) {
                                    choices.push({
                                        name: boilerplate.name,
                                        value: boilerplate
                                    });
                                }
                                return choices;
                            }
                        }
                    ]
                ).then(answers => {
                    Bugfixes.inquirerChildProcessReadLineFix();
                    // Auto-select branch if required
                    if (!isPlainObject(answers.boilerplate)) {
                        boilerplate = boilerplates.values().next().value;
                    } else {
                        boilerplate = answers.boilerplate as any;
                    }
                });
            })
            // Copy the boilerplate code to the app directory
            .then(() => {
                fs.cpSync(boilerplate.path, target, { recursive: true });
                // Remove the boilerplate definition
                fs.unlinkSync(path.join(target, 'lab.boilerplate.json'));
            })
            // Apply the post processing
            .then(() => {
                function replacePlaceholderIn(filename: string, regex: RegExp, value: string)
                {
                    if (!fs.existsSync(filename)) {
                        return;
                    }
                    let envDev = fs.readFileSync(filename).toString('utf-8');
                    envDev = envDev.replace(regex, value);
                    fs.writeFileSync(filename, envDev);
                }
                
                function replaceProjectNameIn(filename: string)
                {
                    replacePlaceholderIn(filename, /§PROJECT_NAME§|{{PROJECT_NAME}}/g, projectName + '');
                    replacePlaceholderIn(filename, /§PROJECT_SHORT_NAME§|{{PROJECT_SHORT_NAME}}/g, projectShortName + '');
                }
                
                // Check if we have stuff to replace
                if (isArray(boilerplate.replaceProjectNameIn)) {
                    forEach(boilerplate.replaceProjectNameIn, (filename: string) => {
                        filename = path.join(target, filename);
                        replaceProjectNameIn(filename);
                    });
                }
            })
            // Create local git repository
            .then(() => {
                git.initializeRepo(target);
            })
            // Done
            .then(() => {
                console.log(chalk.greenBright(
                    'All done! Created a new project: "' + projectName + '" at: ' + target + ' using the "' +
                    boilerplate.name + '" boilerplate! You can now go there an start it with ' +
                    '"lab up" - Happy coding :D'));
            })
            .catch((state: unknown) => {
                if (state === false) {
                    console.log('Ok, aborting the process!');
                    return Promise.resolve();
                }
                return Promise.reject(state);
            })
            .then(removeCheckout, (err: unknown) => {
                removeCheckout();
                return Promise.reject(err);
            });
    }
    
    /**
     * Finds all boilerplates (lab.boilerplate.json files with a "name") in the cloned repository
     */
    protected static findBoilerplates(checkoutTarget: string): Map<string, BoilerplateDefinition>
    {
        console.log('Searching for boilerplates...');
        const boilerplates: Map<string, BoilerplateDefinition> = new Map();
        const boilerplateFiles = globSync('**/lab.boilerplate.json', {absolute: true, cwd: checkoutTarget});
        forEach(boilerplateFiles, (boilerplateFile: string) => {
            const content = fs.readFileSync(boilerplateFile).toString('utf-8');
            const definition: BoilerplateDefinition = JSON.parse(content);
            if (!isPlainObject(definition)) {
                console.error('Invalid boiler plate at: ' + boilerplateFile);
                return;
            }
            if (!isString(definition.name) || isEmpty(definition.name)) {
                console.error('Invalid boiler plate at: ' + boilerplateFile + ', "name" is a required field!');
                return;
            }
            definition.path = path.dirname(boilerplateFile);
            boilerplates.set(boilerplateFile, definition);
        });
        return boilerplates;
    }
}