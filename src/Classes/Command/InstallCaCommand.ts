/*
 * Copyright 2021 LABOR.digital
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
 * Last modified: 2021.04.08 at 17:55
 */

import {ElevatedProcess} from '../Api/ElevatedProcess';
import {AppContext} from '../Core/AppContext';
import {CommandStack} from '../Core/Command/CommandStack';

export class InstallCaCommand
{
    /**
     * Executes the command
     * @param run
     * @param context
     * @param stack
     * @param otherArgs
     */
    public async execute(
        run: string,
        context: AppContext,
        stack: CommandStack,
        otherArgs: Array<string>
    ): Promise<AppContext>
    {
        // Exact case matters: Linux file systems are case-sensitive
        const certPath = require.resolve('@labor-digital/ssl-certs/rootca/LaborRootCA.crt');
        
        const command = context.platform.choose({
            windows: 'powershell -command "Import-Certificate -Filepath \\"' + certPath +
                     '\\" -CertStoreLocation cert:\\LocalMachine\\Root"',
            darwin: 'security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain "' +
                    certPath + '"',
            // One "sh -c" so every step runs under the single sudo ElevatedProcess prepends.
            // Debian/Ubuntu: update-ca-certificates (/usr/share/ca-certificates would need a ca-certificates.conf entry).
            // Fedora/RHEL/Arch: update-ca-trust with the distro's anchors directory.
            linux: 'sh -c \'set -e; ' +
                   'if command -v update-ca-certificates >/dev/null 2>&1; then ' +
                   'mkdir -p /usr/local/share/ca-certificates; ' +
                   'cp "' + certPath + '" /usr/local/share/ca-certificates/LaborRootCA.crt; update-ca-certificates; ' +
                   'elif command -v update-ca-trust >/dev/null 2>&1; then ' +
                   'd=/etc/pki/ca-trust/source/anchors; [ -d "$d" ] || d=/etc/ca-certificates/trust-source/anchors; ' +
                   'mkdir -p "$d"; cp "' + certPath + '" "$d/LaborRootCA.crt"; update-ca-trust; ' +
                   'else echo "lab: no update-ca-certificates or update-ca-trust found, install the CA manually: ' +
                   certPath + '" >&2; exit 1; fi\''
        });
        
        (new ElevatedProcess(context)).exec(command);
        
        return context;
    }
    
}