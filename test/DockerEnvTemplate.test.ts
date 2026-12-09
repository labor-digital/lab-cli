import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { DockerEnv } from '../src/Classes/Core/DockerApp/DockerEnv';
import { DockerEnvTemplate } from '../src/Classes/Core/DockerApp/DockerEnvTemplate';

describe('DockerEnvTemplate LAB_CLI_KEEP', () => {
    let dir: string;
    const envFile = () => path.join(dir, '.env');
    const tplFile = () => path.join(dir, '.env.template');
    const regenerate = () => new DockerEnvTemplate(tplFile()).writeTemplate(new DockerEnv(envFile()));

    beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-env-tpl-')); });
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    it('copies kept values template -> .env and never writes local values into the template', () => {
        fs.writeFileSync(tplFile(), 'LAB_CLI_KEEP=PROJECT_ENV\nPROJECT_ENV=dev\nAPP_PASS=');
        fs.writeFileSync(envFile(), 'LAB_CLI_KEEP=PROJECT_ENV,APP_PASS\nPROJECT_ENV=local\nAPP_PASS=secret\nNEW_KEY=x');

        regenerate();

        expect(fs.readFileSync(tplFile(), 'utf-8')).toBe('LAB_CLI_KEEP=PROJECT_ENV\nPROJECT_ENV=dev\nAPP_PASS=\nNEW_KEY=');
        expect(fs.readFileSync(envFile(), 'utf-8')).toBe('LAB_CLI_KEEP=PROJECT_ENV\nPROJECT_ENV=dev\nAPP_PASS=secret\nNEW_KEY=x');
    });

    it('bootstraps a missing template from the .env, keeping the LAB_CLI_KEEP values', () => {
        fs.writeFileSync(envFile(), 'LAB_CLI_KEEP=PROJECT_ENV\nPROJECT_ENV=dev\nAPP_PASS=secret');

        regenerate();

        expect(fs.readFileSync(tplFile(), 'utf-8')).toBe('LAB_CLI_KEEP=PROJECT_ENV\nPROJECT_ENV=dev\nAPP_PASS=');
    });
});
