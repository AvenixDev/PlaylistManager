const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto').webcrypto;
const sp = require('./spotify-connect.js');
const redirect = 'https://playlistmanager-web.onrender.com/ios-spotify-callback.html';
const deepLink = 'com.yelaziry10.playlistmanager://spotify-callback';
const pendingKey = 'pm-spotify-pkce-v1';
function fakeIOS() {
    const storage = new Map();
    const env = {
        crypto,
        location: {origin: 'capacitor://localhost', href: 'capacitor://localhost/'},
        sessionStorage: {
            setItem: (k,v) => storage.set(k,v),
            getItem: k => storage.get(k) || null,
            removeItem: k => storage.delete(k)
        },
        Capacitor: { getPlatform: () => 'ios', Plugins: {
            AppLauncher: { async openUrl({url}) { env.opened = url; return {completed: true}; } }
        }}
    };
    return env;
}
async function mockFooter(plugins, platform='ios') {
    const source=fs.readFileSync(path.join(__dirname,'app.js'),'utf8');
    const start=source.lastIndexOf('help();\n\nif (window.Capacitor')>=0 ? source.lastIndexOf('help();\n\nif (window.Capacitor') : source.lastIndexOf('help();\r\n\r\nif (window.Capacitor');
    assert(start >= 0);
    const footer=source.slice(start,source.lastIndexOf('})();'));
    const observed={urls:[], messages:[],ready:false};
    const ctx={window:{Capacitor:{getPlatform:()=>platform,Plugins:plugins}},
        spotifyNativeReady:false, help(){}, message(m){observed.messages.push(m);},
        async restoreSpotifyCallback(url){observed.urls.push(url);}, console:{warn(){}}};
    vm.runInNewContext(footer,ctx);
    await new Promise(r=>setImmediate(r));
    observed.ready=ctx.spotifyNativeReady;
    return observed;
}
(async()=>{
    let env=fakeIOS();
    await sp.authorize(env);
    const auth=new URL(env.opened);
    assert.equal(auth.origin,'https://accounts.spotify.com');
    assert.equal(auth.searchParams.get('redirect_uri'),redirect);
    assert.equal(auth.searchParams.get('scope'),'user-library-read');
    assert.equal(auth.searchParams.get('code_challenge_method'),'S256');
    assert(!auth.searchParams.has('client_secret'));
    const state=auth.searchParams.get('state');
    assert.equal(sp.takeCallback(env),null);
    assert.equal(sp.takeCallback(env,'https://example.invalid/?code=fake&state='+state),null);
    assert.match(sp.takeCallback(env,deepLink+'?code=fake&state=wrong').error,/invalid/);
    const callback=sp.takeCallback(env,deepLink+'?code=fake-code&state='+state);
    assert.equal(callback.code,'fake-code');
    assert.equal(callback.redirectUri,redirect);
    assert.equal(Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(callback.verifier))).toString('base64url'),auth.searchParams.get('code_challenge'));
    assert.equal(env.sessionStorage.getItem(pendingKey),null);
    assert(sp.takeCallback(env,deepLink+'?code=fake-code&state='+state).error);
    let calls=0;
    const result=await sp.readLiked(callback,()=>{},async(url,opts)=>{
        calls++;
        if(url.includes('/api/token')) {
            assert.equal(opts.body.get('redirect_uri'),redirect);
            assert.equal(opts.body.get('code'),'fake-code');
            assert(!opts.body.has('client_secret'));
            return new Response(JSON.stringify({access_token:'fake-token',scope:'user-library-read',refresh_token:'not-stored'}));
        }
        assert.equal(opts.headers.Authorization,'Bearer fake-token');
        return new Response(JSON.stringify({items:[{track:{id:'0123456789012345678901',name:'Test song',type:'track',artists:[{name:'Test artist'}],album:{name:'Test album'}}}],next:null,total:1}));
    });
    assert.equal(calls,2);
    assert.equal(result.items[0].track.name,'Test song');
    assert(!JSON.stringify(result).includes('fake-token'));
    assert(!callback.code && !callback.verifier);
    env=fakeIOS(); await sp.authorize(env);
    assert.match(sp.takeCallback(env,deepLink+'?error=access_denied&state='+new URL(env.opened).searchParams.get('state')).error,/declined/);
    env=fakeIOS(); delete env.Capacitor.Plugins.AppLauncher;
    await assert.rejects(sp.authorize(env),/plugin unavailable/);
    assert.equal(env.sessionStorage.getItem(pendingKey),null);
    env=fakeIOS(); env.Capacitor.Plugins.AppLauncher.openUrl=async()=>({completed:false});
    await assert.rejects(sp.authorize(env),/Unable to open/);
    assert.equal(env.sessionStorage.getItem(pendingKey),null);
    let listener;
    const ready=await mockFooter({App:{async addListener(name,fn){assert.equal(name,'appUrlOpen');listener=fn;}},AppLauncher:{openUrl(){}}});
    assert(ready.ready);
    listener({url:deepLink});
    await new Promise(r=>setImmediate(r));
    assert.deepEqual(ready.urls,[deepLink]);
    const missing=await mockFooter({});
    assert(!missing.ready);
    assert.match(missing.messages[0],/Local playback still works/);
    const rejected=await mockFooter({App:{async addListener(){throw Error('native registration failure');}},AppLauncher:{openUrl(){}}});
    assert(!rejected.ready);
    assert.match(rejected.messages[0],/authentication is unavailable/);
    const web=await mockFooter({},'web');
    assert.deepEqual(web.urls,[undefined]);
    console.log('PASS: native external-browser URL, PKCE state and challenge, callback/redirect checks, one-time code, fake token exchange and liked-song import, denial, missing/cancelled launcher, guarded listener startup, and web footer.');
})().catch(e=>{console.error(e);process.exitCode=1;});
