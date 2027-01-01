"""Exercise cache installation, quote snapshots and reconnect against local fixture responses."""
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
from workspace_panel import serve, ORIGIN


def check(browser,width):
    ctx=browser.new_context(viewport=dict(width=width,height=800),has_touch=True,is_mobile=width<600)
    page=ctx.new_page()
    page.set_default_timeout(7500)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    cloud={}
    def router(route):
        req=route.request
        path=urlparse(req.url).path
        if path=='/api/duct-sync':
            body=req.post_data_json
            if body['action']=='list':
                return route.fulfill(json=dict(owner='account',rows=[dict(key=k,modified=10000,version=v['version']) for k,v in cloud.items()]))
            key=body['key']
            version=cloud.get(key,{}).get('version',0)
            if body['action']=='get':
                return route.fulfill(json=cloud[key])
            if body['version']!=version:
                return route.fulfill(status=409,json={})
            cloud[key]=dict(version=version+1,data=body['data'])
            return route.fulfill(json=dict(version=version+1))
        if path in ('/api/visit','/api/session','/api/save-check'):
            return route.fulfill(json=dict(provider='Google',member=True,owner=False))
        return serve(route)
    ctx.route('**/*',router)
    button=lambda text:page.get_by_role('button',name=text,exact=True)
    desk=page.get_by_role('region',name='Quote revisions and sync')
    toggle=page.get_by_role('button',name='Quote revisions & offline sync')
    def edit(rate):
        page.get_by_role('button',name='Quick price').tap()
        field=page.get_by_label('Supplier rate',exact=True)
        field.fill(str(rate))
        field.blur()
    try:
        page.goto(ORIGIN+'/?app=kerfmesh.duct&feature=sheet-cost')
        toggle.tap()
        button('Issue R1').tap()
        expect(button('Issue R2')).to_be_visible()
        assert not cloud
        edit(950)
        expect(desk).to_contain_text('Price change +')
        button('Issue R2').tap()
        expect(button('Issue R3')).to_be_visible()
        desk.get_by_label('Compare from').select_option(index=0)
        desk.get_by_label('Compare to').select_option(index=2)
        expect(desk).to_contain_text('Price change +')
        with page.expect_download() as download:
            button('Download R1 PDF').tap()
        assert download.value.path().read_bytes().startswith(b'%PDF')
        assert desk.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        button('Enable sync').tap()
        expect(button('Sync now')).to_be_visible()
        expect(desk).to_contain_text('Synced')
        button('Prepare offline').tap()
        expect(desk).to_contain_text('Offline ready',timeout=35000)
        link=desk.get_by_role('link',name='Open device copy').get_attribute('href')
        ctx.set_offline(True)
        ctx.unroute('**/*',router)
        page.goto(ORIGIN+link)
        toggle.tap()
        expect(button('Issue R3')).to_be_visible()
        edit(1100)
        expect(page.get_by_text('Waiting to sync',exact=False)).to_be_visible()
        page.reload()
        toggle.tap()
        page.get_by_role('button',name='Quick price').tap()
        expect(page.get_by_label('Supplier rate',exact=True)).to_have_value('1100')
        ctx.route('**/*',router)
        ctx.set_offline(False)
        expect(desk).to_contain_text('version 2')
        key=next(iter(cloud))
        assert len(cloud[key]['data']['history'])==2
        cloud[key]['version']=3
        button('Issue R3').tap()
        expect(button('Sync as new job')).to_be_visible()
        button('Sync as new job').tap()
        expect(desk).to_contain_text('version 1')
        assert len(cloud)==2 and len(cloud[key]['data']['history'])==2
        button('My jobs').tap()
        expect(desk).to_contain_text('On this device')
        desk.get_by_role('button',name='Load '+key[:8]).tap()
        with ctx.expect_page() as opened:
            desk.get_by_role('link',name='Open cloud copy').tap()
        remote=opened.value
        remote.get_by_role('button',name='Quote revisions & offline sync').tap()
        expect(remote.get_by_role('button',name='Issue R3',exact=True)).to_be_visible()
        assert not errors,errors
        print('Offline edit, reload, reconnect, conflict copy and quote comparison passed',width,flush=True)
    except Exception:
        print(errors, page.locator('body').inner_text()[:740],flush=True)
        raise
    finally:
        ctx.close()


def guest(browser):
    page=browser.new_page(viewport=dict(width=390,height=800),has_touch=True,is_mobile=True)
    page.route('**/*',serve)
    page.goto(ORIGIN+'/?app=kerfmesh.duct&feature=sheet-cost&revisions=1')
    page.get_by_role('button',name='Issue R1').tap()
    expect(page.get_by_role('heading',name='Sign in to save')).to_be_visible()
    assert not page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('km-duct-job:'))")
    page.close()
    print('Guest gate passed',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for size in [320,390,1280]:
            check(browser,size)
        guest(browser)
        browser.close()
