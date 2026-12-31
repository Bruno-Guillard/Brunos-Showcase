const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
const css=fs.readFileSync(__dirname+'/../styles.css','utf8');
const index=fs.readFileSync(__dirname+'/../index.html','utf8');
const sw=fs.readFileSync(__dirname+'/../sw.js','utf8');
const testSource=app.slice(0,app.lastIndexOf('\n  refresh();'))+`
  globalThis.test={visibleShowcaseData,visibleShowcaseItems,groupPhotos,cardSkeleton,renderGrid,
    setState(data){state={items:data.items,photosByItem:groupPhotos(data.photos)};}};
})();`;
class Element{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.className='';this._html='';this.textContent='';this.hidden=false;}
  set innerHTML(v){this._html=v;this.children=[];}
  get innerHTML(){return this._html;}
  appendChild(el){this.children.push(el);return el;}
  setAttribute(k,v){this.attributes[k]=v;}
  addEventListener(){}
}
const els=new Map();
const ctx={console,document:{getElementById(id){if(!els.has(id))els.set(id,new Element());return els.get(id)},createElement(tag){return new Element(tag)}},URL,Map,Set};
vm.createContext(ctx);vm.runInContext(testSource,ctx);
const t=ctx.test;
const available=[1,2,3].map(id=>({id:'available'+id,sale_status:'available',listing_title:'Montre disponible '+id,asking_price:100}));
const sold=[1,2,3,4,5,6,7].map(id=>({id:'sold'+id,sale_status:'sold',listing_title:'Montre vendue '+id,asking_price:120}));
const hidden={id:'hidden',sale_status:'draft',listing_title:'NE PAS AFFICHER'};
const input={items:[...available,...sold,hidden],photos:[{item_id:'hidden',storage_path:'private'}]};
const visible=t.visibleShowcaseData(input);
assert.equal(visible.items.length,8);assert.equal(visible.photos.length,0);
assert.deepEqual(Array.from(visible.items,x=>x.id),[...available,...sold.slice(0,5)].map(x=>x.id));
(async()=>{
 t.setState(visible);await t.renderGrid();
 const grid=els.get('grid');
 assert.equal(grid.children.length,2);
 const [first,second]=grid.children;
 assert.equal(first.children[0].textContent,'Montres disponibles');
 assert.equal(second.children[0].textContent,'Dernières vendues');
 assert.equal(first.children[1].children.length,3);
 assert.equal(second.children[1].children.length,5);
 assert.equal(first.children[1].children[0].dataset.saleStatus,'available');
 assert.equal(second.children[1].children[0].dataset.saleStatus,'sold');
 assert.match(second.children[1].children[0].innerHTML,/VENDU/);
 assert.equal(els.get('empty').hidden,true);
 t.setState({items:[],photos:[]});await t.renderGrid();
 assert.equal(grid.children.length,0);assert.equal(els.get('empty').hidden,false);
 assert.match(css,/--primary:#355752/);assert.match(css,/snow-crystal\.webp\?v=2/);assert.match(css,/background-size:384px 384px/);
 assert.match(css,/opacity:\.38/);assert.match(css,/saira-expanded-bold-italic\.woff/);
 assert.match(index,/styles\.css\?v=1\.9/);assert.match(index,/noindex,nofollow/);
 assert.match(sw,/styles\.css\?v=1\.9/);assert.match(sw,/snow-crystal\.webp\?v=2/);assert.match(sw,/saira-expanded-bold-italic\.woff/);
 assert.match(sw,/k\.startsWith\('brunos-showcase-'\)/);
 assert.match(index,/href="https:\/\/www\.vinted\.fr\/member\/308974040" target="_blank" rel="noopener noreferrer"/);
 assert(index.indexOf('class="contactLink"')<index.indexOf('id="grid"'));
 assert.match(index,/aria-label="Voir le profil de Bruno sur Vinted"/);
 console.log('OK : sélection publique inchangée, 5 ventes maximum, sections, fonds, police, cache isolé.');
})().catch(err=>{console.error(err);process.exitCode=1;});
