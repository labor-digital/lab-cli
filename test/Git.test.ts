import * as childProcess from 'child_process';
import {Git} from '../src/Classes/Api/Git';

jest.mock('child_process');

describe('Git', () => {
    it('clone passes the repository url as one argument, without a shell', () => {
        const url = 'https://example.com/repo name.git; touch /tmp/pwned';
        new Git({} as any).clone(url, '/tmp/target dir');

        expect(childProcess.execFileSync).toHaveBeenCalledWith(
            'git', ['clone', '--', url, '/tmp/target dir'], {stdio: 'inherit'});
        expect(childProcess.execSync).not.toHaveBeenCalled();
    });
});
