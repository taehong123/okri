import test from "node:test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

test("approved Apple profiles retain app, signing, expiry and capability guards", () => {
  execFileSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", `
import copy, datetime, importlib.util
spec = importlib.util.spec_from_file_location('profile', 'scripts/verify-apple-profile.py')
module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
now = datetime.datetime(2026, 12, 11, tzinfo=datetime.timezone.utc)
profile = {'UUID':'00000000-1111-2222-3333-444444444444', 'TeamIdentifier':['ABCDEFGHIJ'],
 'ExpirationDate':datetime.datetime(2027, 1, 1), 'DeveloperCertificates':[b'certificate'],
 'Entitlements':{'application-identifier':'ABCDEFGHIJ.ai.okri.app', 'get-task-allow':False,
 'com.apple.developer.applesignin':['Default']}}
assert module.verify(profile, b'certificate', 'ABCDEFGHIJ', False, now) == profile['UUID']
def rejected(value, certificate=b'certificate', remote=False):
 try: module.verify(value, certificate, 'ABCDEFGHIJ', remote, now)
 except ValueError: return
 raise AssertionError('Unsafe profile was accepted')
rejected(profile, b'another certificate'); rejected(profile, remote=True)
for path, value in [('UUID','invalid'), ('TeamIdentifier',['ZZZZZZZZZZ']), ('ExpirationDate',datetime.datetime(2026, 1, 1)), ('ProvisionedDevices',['device']), ('ProvisionsAllDevices',True)]:
 changed=copy.deepcopy(profile); changed[path]=value; rejected(changed)
for key, value in [('application-identifier','ABCDEFGHIJ.other.app'), ('get-task-allow',True), ('com.apple.developer.applesignin',[])]:
 changed=copy.deepcopy(profile); changed['Entitlements'][key]=value; rejected(changed)
profile['Entitlements']['aps-environment']='production'
assert module.verify(profile, b'certificate', 'ABCDEFGHIJ', True, now) == profile['UUID']
`], { cwd: fileURLToPath(new URL("../", import.meta.url)), stdio: "pipe" });
});
