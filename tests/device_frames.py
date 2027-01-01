"""Run three separate Chromium processes against the packaged device checks.

Use --cpu to exercise Canvas 2D. Timings from emulation are diagnostics only.
"""
import argparse
import json
import os
from statistics import median

from playwright.sync_api import expect, sync_playwright
from workspace_panel import ORIGIN, serve


def measure(pw, cpu):
    args = ['--disable-webgl'] if cpu else ['--enable-unsafe-swiftshader']
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=args)
    try:
        page = browser.new_page(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
        page.route('**/*', serve)
        page.goto(ORIGIN + '/checks/index.html')
        button = page.get_by_role('button', name='Run 100k triangles')
        button.click()
        expect(button).to_be_enabled(timeout=60000)
        data = json.loads(page.locator('#history pre').first.text_content())
        assert 'error' not in data, data
        assert data['triangles'] == 100000 and data['parts'] == 500
        first, repeat = data['passes']
        assert len(first['picks']) == 6 and all(p['agree'] for p in first['picks'])
        assert repeat['interval'] and repeat['interval']['count'] == 20
        if cpu:
            assert data['backend'] == 'Canvas 2D'
        return dict(backend=data['backend'], firstMs=first['firstMs'],
                    repeatP95Ms=repeat['interval']['p95Ms'])
    finally:
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cpu', action='store_true')
    options = parser.parse_args()
    with sync_playwright() as pw:
        results = [measure(pw, options.cpu) for _ in range(3)]
    assert len({r['backend'] for r in results}) == 1, results
    print(json.dumps(dict(trials=results, medianFirstMs=median(r['firstMs'] for r in results))))
