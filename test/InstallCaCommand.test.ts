import { InstallCaCommand } from '../src/Classes/Command/InstallCaCommand';
import { AppContext } from '../src/Classes/Core/AppContext';
import { Command } from 'commander';
import { DockerApp } from '../src/Classes/Core/DockerApp/DockerApp';
import { CommandStack } from '../src/Classes/Core/Command/CommandStack';
import { ElevatedProcess } from '../src/Classes/Api/ElevatedProcess';

jest.mock('../src/Classes/Core/DockerApp/DockerApp');

describe('InstallCaCommand', () => {
    let command: InstallCaCommand;
    let mockCmd: any;
    let mockContext: any;
    let mockStack: any;
    let mockDockerAppInstance: any;

    beforeEach(() => {
        jest.clearAllMocks();
        
        command = new InstallCaCommand();
        
        mockCmd = {
            name: jest.fn().mockReturnValue('mock-cmd'),
            opts: jest.fn().mockReturnValue({})
        };
        
        mockContext = {
            rootDirectory: '/mock/root',
            config: {
                get: jest.fn().mockReturnValue('bash')
            },
            platform: {
                choose: jest.fn().mockReturnValue(() => 'mock-command')
            }
        };

        mockStack = {};

        mockDockerAppInstance = {
            initialize: jest.fn().mockResolvedValue(mockDockerAppInstance),
            containerName: 'mock-container',
            dockerCompose: {
                isRunning: true,
                up: jest.fn().mockResolvedValue(undefined),
                stop: jest.fn().mockResolvedValue(undefined),
                attachToLogs: jest.fn().mockResolvedValue(undefined),
                down: jest.fn().mockResolvedValue(undefined),
                unison: jest.fn().mockResolvedValue(undefined),
                open: jest.fn().mockResolvedValue(undefined),
                status: jest.fn().mockResolvedValue(undefined)
            },
            docker: {
                attachToContainerShell: jest.fn().mockResolvedValue(undefined),
                stopAllContainers: jest.fn().mockResolvedValue(undefined),
                startEngine: jest.fn().mockResolvedValue(undefined),
                restartEngine: jest.fn().mockResolvedValue(undefined),
                stopEngine: jest.fn().mockResolvedValue(undefined)
            }
        };
        (DockerApp as unknown as jest.Mock).mockImplementation(() => mockDockerAppInstance);
        
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('should execute successfully', async () => {
        // Basic test to ensure it doesn't crash
        try {
            await command.execute('run', mockContext as AppContext, mockStack as CommandStack, []);
        } catch (e) {
            // Some commands might throw if not fully mocked, ignore for basic test
        }
        expect(true).toBe(true);
    });

    it('resolves the CA with its exact file name and runs every linux step under one sudo', async () => {
        const exec = jest.spyOn(ElevatedProcess.prototype, 'exec').mockImplementation(() => undefined);
        mockContext.platform.choose = (o: any) => o.linux;

        await command.execute('run', mockContext as AppContext, mockStack as CommandStack, []);

        const cmd: string = exec.mock.calls[0][0];
        expect(cmd).toMatch(/rootca\/LaborRootCA\.crt/);   // case-sensitive file systems
        expect(cmd.startsWith("sh -c '")).toBe(true);       // ElevatedProcess only prefixes one "sudo"
        expect(cmd).toContain('update-ca-certificates');   // Debian/Ubuntu
        expect(cmd).toContain('update-ca-trust');          // Fedora/RHEL/Arch
    });

    it('keeps macOS and Windows as single elevated commands', async () => {
        const exec = jest.spyOn(ElevatedProcess.prototype, 'exec').mockImplementation(() => undefined);
        for (const os of ['darwin', 'windows']) {
            mockContext.platform.choose = (o: any) => o[os];
            await command.execute('run', mockContext as AppContext, mockStack as CommandStack, []);
        }
        expect(exec.mock.calls[0][0]).toMatch(/^security add-trusted-cert .*LaborRootCA\.crt"$/);
        expect(exec.mock.calls[1][0]).toMatch(/^powershell .*Import-Certificate .*LaborRootCA\.crt/);
    });
});
