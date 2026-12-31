import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderPortfolio, safeUrl } from '../site/render.mjs';

// Fixed test fixture, independent of editable production content.
const base=JSON.parse(readFileSync(new URL('./fixtures/portfolio.json',import.meta.url),'utf8'));
const example=structuredClone(base);
example.sections=[{id:'experience',type:'cards',navLabel:'Experience',label:'Work',heading:'Example section',entries:[{title:'Example entry',description:'Example content',visible:true}]}];
example.contact.email='sample@example.com';
example.contact.links=[{label:'Example',url:'https://example.com/',visible:true}];

test('renders visible sections and valid links',()=>{
  const html=renderPortfolio(example);
  assert.match(html,/id="experience"/);
  assert.match(html,/Example entry/);
  assert.match(html,/mailto:sample@example.com/);
});
test('escapes unsafe content and rejects unsafe URLs',()=>{
  const d=structuredClone(example);
  d.profile.headline=['<script>alert(1)</script>'];
  d.contact.links=[{label:'Example',url:'javascript:alert(1)'}];
  const html=renderPortfolio(d);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('javascript:alert(1)'));
  assert.equal(safeUrl('assets/../private/token',{asset:true}),'');
  assert.equal(safeUrl('https://name:pass@example.org/'),'');
});
test('omits hidden fields',()=>{
  const d=structuredClone(example);
  d.sections[0].visible=false;
  d.contact.links[0].visible=false;
  const html=renderPortfolio(d);
  assert.ok(!html.includes('id="experience"'));
  assert.ok(!html.includes('href="https://example.com/"'));
});
