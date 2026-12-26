const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
test('COF usa orígenes propios, sin API key en frontend ni caché de transmisiones',()=>{
 const front=['index.html','js/cof.js','js/cof-shoa.js','js/cof-weather.js'].map(read).join('\n');
 assert.doesNotMatch(front,/panelmodocof\.isroot\.in|modocof-shoa-meteo\.onrender\.com|DMC_API_KEY|DMC_EMAIL/i);
 assert.ok(front.includes('https://multivista-shoa-meteo.onrender.com'));
 assert.ok(front.includes('https://multivista-ledrium-proxy.onrender.com'));
 assert.equal(fs.existsSync(path.join(root,'service-worker.js')),false);
 const manifest=JSON.parse(read('manifest.webmanifest'));assert.match(manifest.name,/multivista/i);
});
