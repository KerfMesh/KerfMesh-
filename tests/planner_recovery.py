"""Mobile browser recovery against the compiled app. Generated designs and stub sessions only."""
import json
import os
import re

from playwright.sync_api import expect, sync_playwright
from workspace_panel import ORIGIN, serve


def button(page, name):
    return page.get_by_role('button', name=name, exact=isinstance(name, str))


def recovery(page):
    button(page, 'Apps and add-ins').tap()
    toggle = button(page, re.compile('^Device recovery'))
    toggle.wait_for()
    if toggle.get_attribute('aria-expanded') == 'false':
        toggle.tap()


def download(page, name):
    with page.expect_download() as saved:
        button(page, name).tap()
    return json.loads(saved.value.path().read_bytes())


def scenario(browser, app, cycle):
    context = browser.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    errors, checks = [], []
    context.set_default_timeout(12000)
    context.route('**/*', serve)
    context.on('page', lambda p: p.on('pageerror', lambda err: errors.append(str(err))))

    def signed_in(route):
        if route.request.url.endswith('/save-check'):
            checks.append(route.request.method)
        route.fulfill(json=dict(provider='Google', owner=False, member=True))

    for path in ('session', 'visit', 'save-check'):
        context.route(ORIGIN + '/api/' + path, signed_in)
    duct = app == 'duct'
    url = ORIGIN + '/?app=kerfmesh.' + app + ('&site=join' if duct else '')
    try:
        writer = context.new_page()
        writer.goto(url)
        recovery(writer)
        button(writer, 'Enable for this workspace').tap()
        expect(button(writer, 'Stop automatic updates')).to_be_visible()
        button(writer, 'Close workspace panel').tap()
        if duct:
            button(writer, 'Pipe').tap()
            length = writer.get_by_label('Next pipe length (m)')
            length.fill(str(0.5 + cycle/10))
            length.blur()
            button(writer, 'Add straight pipe').tap()
        else:
            button(writer, 'Expand tools').tap()
            button(writer, 'Oak').tap()
            button(writer, 'Apply changes').tap()
        recovery(writer)
        expect(writer.get_by_text('This workspace', exact=True)).to_be_visible()
        expected = download(writer, 'Download current project')
        if duct:
            assert expected['values']['legCount'] == 2 and expected['values']['span2'] == 0.5 + cycle/10
        else:
            assert expected['parts'][0]['finish'] == 'Oak'
        writer.close(run_before_unload=False)
        reader = context.new_page()
        reader.goto(url)
        recovery(reader)
        button(reader, 'Open a copy').tap()
        expect(reader.get_by_role('dialog', name='KerfMesh workspace')).to_be_hidden()
        recovery(reader)
        actual = download(reader, 'Download current project')
        assert expected == actual, 'Reopened project changed'
        assert checks == ['POST'] * 3 and not errors, (checks, errors)
        print(app, cycle, 'passed', flush=True)
    finally:
        context.close()


def interruption_checks(browser):
    """An ignored or full write must preserve the previous slot and the open edit."""
    context = browser.new_context(viewport=dict(width=320, height=640), has_touch=True, is_mobile=True)
    context.set_default_timeout(12000)
    context.route('**/*', serve)
    for path in ('session', 'visit', 'save-check'):
        context.route(ORIGIN + '/api/' + path, lambda r: r.fulfill(json=dict(provider='Google', owner=False, member=True)))
    try:
        page = context.new_page()
        page.add_init_script("""{
            const write = Storage.prototype.setItem
            Storage.prototype.setItem = function(k,v) {
                if (k.startsWith('km.recovery.v1.')) {
                    if (window.fault === 'skip') return
                    if (window.fault === 'full') throw new DOMException('Full','QuotaExceededError')
                }
                write.call(this,k,v)
            }
        }""")
        url = ORIGIN + '/?app=kerfmesh.duct&site=join'
        page.goto(url)
        recovery(page)
        button(page, 'Enable for this workspace').tap()
        expect(button(page, 'Stop automatic updates')).to_be_visible()
        button(page, 'Close workspace panel').tap()
        button(page, 'Pipe').tap()
        for fault in ('skip', 'full'):
            page.evaluate('fault=>window.fault=fault', fault)
            button(page, 'Increase Next pipe length').tap()
            button(page, 'Recovery paused · Review').tap()
            before = download(page, 'Download stored copy')
            after = download(page, 'Download current project')
            assert before['values']['nextLength'] != after['values']['nextLength']
            page.evaluate('window.fault=null')
            button(page, 'Retry last copy').tap()
            expect(button(page, 'Stop automatic updates')).to_be_visible()
            assert download(page, 'Download stored copy') == after
            button(page, 'Close workspace panel').tap()

        # A failed session check must stop writes, even though the loaded
        # planner remains usable. Only the save-check request is interrupted.
        def offline(route):
            route.abort('internetdisconnected')

        page.route(ORIGIN + '/api/save-check', offline)
        button(page, 'Save').tap()
        expect(page.get_by_role('heading', name='Check your connection')).to_be_visible()
        button(page, 'Cancel save').tap()
        page.unroute(ORIGIN + '/api/save-check', offline)
        button(page, 'Increase Next pipe length').tap()
        button(page, 'Recovery paused · Review').tap()
        assert download(page, 'Download stored copy') == after
        after = download(page, 'Download current project')
        button(page, 'Retry last copy').tap()
        expect(button(page, 'Stop automatic updates')).to_be_visible()
        assert download(page, 'Download stored copy') == after
        button(page, 'Close workspace panel').tap()

        # A real second tab removes the generated copy. No write may recreate
        # that slot behind its back, even when retrying in the first tab.
        peer = context.new_page()
        peer.goto(url)
        recovery(peer)
        peer.once('dialog', lambda d: d.accept())
        button(peer, 'Delete copy').tap()
        expect(peer.get_by_text('No recovery copies yet.')).to_be_visible()
        page.bring_to_front()
        button(page, 'Recovery paused · Review').tap()
        button(page, 'Retry last copy').tap()
        expect(page.get_by_text('No recovery copies yet.')).to_be_visible()
        button(page, 'Save separate copy').tap()
        expect(button(page, 'Stop automatic updates')).to_be_visible()
        assert download(page, 'Download stored copy') == after
        expect(button(peer, 'Open a copy')).to_be_visible()
        print('Skipped writes, quota, offline authorization, retry, two tabs and separate copy passed', flush=True)
    finally:
        context.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for cycle in range(1, 11):
            for app in ['duct', 'interior']:
                scenario(browser, app, cycle)
        interruption_checks(browser)
        browser.close()
