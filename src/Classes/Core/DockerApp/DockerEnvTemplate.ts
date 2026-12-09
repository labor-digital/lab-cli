import {forEach} from '../Utils/ForEachHelper';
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
 * Last modified: 2020.04.07 at 13:33
 */


import * as fs from 'fs';
import {DockerEnv} from './DockerEnv';

export class DockerEnvTemplate extends DockerEnv
{
    
    /**
     * Writes the template file for the given docker .env file.
     *
     * The committed template is the source of truth for the keys listed in its LAB_CLI_KEEP:
     * their values are copied template -> .env, never .env -> template. Only when no template
     * exists yet is it bootstrapped from the .env (including the .env's LAB_CLI_KEEP values).
     * @param env
     */
    public writeTemplate(env: DockerEnv): void
    {
        const source: DockerEnv = this._env.size > 0 ? this : env;
        const keepValuesFor = (source.get('LAB_CLI_KEEP', '') ?? '').split(',').map(v => v.trim()).filter(v => v !== '');
        keepValuesFor.push('LAB_CLI_KEEP');

        if (source === this) {
            keepValuesFor.forEach(k => {
                const v = this.get(k);
                // An empty template value dictates nothing, so the local value stays untouched
                if (v !== undefined && v !== null && v !== '') {
                    env.set(k, v);
                }
            });
        }

        const cleaned: Map<string, string> = new Map();
        forEach(env.getAll(), (v: string, k: string) => {
            cleaned.set(k, keepValuesFor.indexOf(k) === -1 ? '' : (source.get(k) ?? ''));
        });
        this._tpl = env.tpl;
        this._env = cleaned;
        this.write(true);
    }

    /**
     * Reads the existing template (if any), so its LAB_CLI_KEEP values can be applied to the .env
     */
    protected read(): void
    {
        if (fs.existsSync(this._filename)) {
            super.read();
            return;
        }
        this._tpl = '';
        this._env = new Map();
    }
}