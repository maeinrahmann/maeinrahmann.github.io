import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderPortfolio} from '../site/render.mjs';
import {validatePortfolio} from '../admin-backend/schema.mjs';
const base=JSON.parse(readFileSync(new URL('./fixtures/portfolio.json',import.meta.url),'utf8'));
const origin='https://studio.example.com';
const example=()=>{
  const d=validatePortfolio(base,origin);
  Object.assign(d.site,{searchName:'Example Full Name',alternateNames:['Example Person','Example Other Name'],searchEmployer:'Example Company',googleSiteVerification:'test_token-123'});
  d.contact.links=[{label:'GitHub',url:'https://github.com/example-person',visible:true},{label:'LinkedIn',url:'https://www.linkedin.com/in/example-person/',visible:true},{label:'Hidden',url:'https://github.com/hidden-person',visible:false},{label:'Unrelated',url:'https://github.com/example-person/repo',visible:true}];
  return validatePortfolio(d,origin);
};
const ld=html=>JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1]);
test('search metadata identifies a single person and includes only visible external profiles',()=>{
  const html=renderPortfolio(example());
  const graph=ld(html)['@graph'];
  const p=graph.find(x=>x['@type']==='Person');
  const page=graph.find(x=>x['@type']==='ProfilePage');
  assert.equal(p.name,'Example Full Name');
  assert.deepEqual(p.alternateName,['Example Person','Example Other Name']);
  assert.equal(p.worksFor.name,'Example Company');
  assert.deepEqual(p.sameAs,['https://github.com/example-person','https://www.linkedin.com/in/example-person/']);
  assert.equal(page.mainEntity['@id'],p['@id']);
  assert.equal(p.url,'https://maeinrahmann.github.io/');
  assert.match(p.image,/^https:\/\/maeinrahmann.github.io\/assets\//);
  assert.match(html,/<meta name="google-site-verification" content="test_token-123">/);
  assert.match(html,/<meta name="robots" content="index,follow,max-image-preview:large">/);
  assert.match(html,/<link rel="canonical" href="https:\/\/maeinrahmann.github.io\/">/);
});
test('search metadata rejects verification markup and escapes hostile script text',()=>{
  const d=example();
  d.site.searchName='</script><script>alert(1)</script>';
  const html=renderPortfolio(d);
  assert.equal(ld(html)['@graph'].find(x=>x['@type']==='Person').name,d.site.searchName);
  assert.ok(!html.includes('</script><script>alert(1)</script>'));
  d.site.googleSiteVerification='<meta content="abc">';
  assert.throws(()=>validatePortfolio(d,origin),/verification token only/);
});
test('private previews have no indexing directives, verification token or structured data for public discovery',()=>{
  const html=renderPortfolio(example(),{inlineAsset:x=>'https://maeinrahmann.github.io/'+x});
  assert.match(html,/<meta name="robots" content="noindex,nofollow">/);
  assert.doesNotMatch(html,/google-site-verification|application\/ld\+json/);
});
