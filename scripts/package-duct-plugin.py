"""Package only the distribution manifest, remote connection and referenced icon."""
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
source = root / 'plugins' / 'kerfmesh-duct-planner'
target = root / 'hosted' / 'duct-plugin' / (source.name + '.zip')
manifest = '.codex-plugin/plugin.json'
config = '.mcp.json'
icon = 'assets/logo.svg'
plugin = json.loads((source / manifest).read_text(encoding='utf-8'))
listing = plugin['interface']
details = plugin['extensions']['com.openai']
cases = details['review']['test_cases']
assert plugin['name'] == source.name and plugin['mcpServers'] == './' + config
assert listing['logo'] == listing['composerIcon'] == './' + icon
assert 'viewBox="0 0 48 48"' in (source / icon).read_text()
assert 0 < len(listing['displayName']) <= 30 and 0 < len(listing['shortDescription']) <= 30
assert 0 < len(listing['defaultPrompt']) <= 3
assert len(set(listing['defaultPrompt'])) == len(listing['defaultPrompt'])
assert all(0 < len(p) <= 128 and '@' not in p for p in listing['defaultPrompt'])
assert all(listing[k].startswith('https://kerfmesh.com/') for k in
           ['websiteURL', 'supportURL', 'privacyPolicyURL', 'termsOfServiceURL'])
assert len(cases['positive']) == 5 and len(cases['negative']) == 3
assert all(c['tools_triggered'] == 'preview_duct_route' for c in cases['positive'])
assert all(c['description'] and c['prompt'] and c['expected_behavior'] for group in cases.values() for c in group)
assert details['review']['demo_recording_url'].startswith('https://kerfmesh.com/duct-plugin/')
assert details['publication']['countries'] == []
connection = json.loads((source / config).read_text())
assert connection == {'mcpServers': {'kerfmesh-duct': {
    'url': 'https://kerfmesh.com/api/duct-mcp', 'extensions': {'com.openai': {'auth': {'type': 'none'}}}}}}

target.parent.mkdir(exist_ok=True, parents=True)
with ZipFile(target, 'w') as archive:
    for name in [manifest, config, icon]:
        info = ZipInfo(name)
        info.external_attr = 0o100644 << 16
        archive.writestr(info, (source / name).read_bytes(), compress_type=ZIP_DEFLATED)
with ZipFile(target) as archive:
    assert archive.testzip() is None
    assert archive.namelist() == [manifest, config, icon]
print(target, target.stat().st_size, 'bytes')
