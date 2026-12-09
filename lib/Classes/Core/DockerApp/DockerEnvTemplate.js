"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.DockerEnvTemplate = void 0;
const ForEachHelper_1 = require("../Utils/ForEachHelper");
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
const fs = __importStar(require("fs"));
const DockerEnv_1 = require("./DockerEnv");
class DockerEnvTemplate extends DockerEnv_1.DockerEnv {
    /**
     * Writes the template file for the given docker .env file.
     *
     * The committed template is the source of truth for the keys listed in its LAB_CLI_KEEP:
     * their values are copied template -> .env, never .env -> template. Only when no template
     * exists yet is it bootstrapped from the .env (including the .env's LAB_CLI_KEEP values).
     * @param env
     */
    writeTemplate(env) {
        var _a;
        const source = this._env.size > 0 ? this : env;
        const keepValuesFor = ((_a = source.get('LAB_CLI_KEEP', '')) !== null && _a !== void 0 ? _a : '').split(',').map(v => v.trim()).filter(v => v !== '');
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
        const cleaned = new Map();
        (0, ForEachHelper_1.forEach)(env.getAll(), (v, k) => {
            var _a;
            cleaned.set(k, keepValuesFor.indexOf(k) === -1 ? '' : ((_a = source.get(k)) !== null && _a !== void 0 ? _a : ''));
        });
        this._tpl = env.tpl;
        this._env = cleaned;
        this.write(true);
    }
    /**
     * Reads the existing template (if any), so its LAB_CLI_KEEP values can be applied to the .env
     */
    read() {
        if (fs.existsSync(this._filename)) {
            super.read();
            return;
        }
        this._tpl = '';
        this._env = new Map();
    }
}
exports.DockerEnvTemplate = DockerEnvTemplate;
//# sourceMappingURL=DockerEnvTemplate.js.map