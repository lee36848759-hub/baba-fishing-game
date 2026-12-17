'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const labels=readFileSync(join(__dirname,'../rpg/fish-labels.js'),'utf8');
const source=readFileSync(join(__dirname,'../rpg/admin/character.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function harness(last='돌돔'){
 const nodes=new Map();
 function el(){
  return {
   value:'',textContent:'',open:false,children:[],dataset:{},
   append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
   add(item){this.append(item)},addEventListener(){},setAttribute(){},focus(){},
   showModal(){this.open=true},close(){this.open=false},querySelector:()=>el(),
   set innerHTML(s){for(const [,id] of s.matchAll(/ id="([^"]+)"/g))nodes.set(id,el())}
  };
 }
 const get=id=>nodes.get(id);
 nodes.set('gameAdmin',{...el(),open:true});
 nodes.set('location',{...el(),value:'rocks'});
 const events=[],saved=[],writes=[],document={createElement:el,getElementById:get,body:el()};
 const setup=runInNewContext(labels+'\n'+source+'\nsetupAdminCharacter',{document,BabaDialog:{picker(){}},Option:function(){},crypto:require('node:crypto').webcrypto});
 const roster={member_id:'account',nickname:'테스트',active:'nami',characters:[{id:'nami',level:62},{id:'sanji',level:52}]};
 const catalog={rocks:['우럭','광어',last]};
 let fail=false;
 const desk=setup({RPG:{heroes:{nami:['나미'],sanji:['상디']}},catalog,names:{rocks:'갯바위'},locations:['rocks'],
  allowed:()=>true,onChange:t=>events.push(t),
  api:async(action,args)=>{
   if(action==='adminMarkJournal'){
    writes.push({...args});
    if(fail){fail=false;throw Error('응답 지연')}
    saved.push(...(args.mode==='point'?catalog.rocks:[args.species]));
    return {added:1,seenAdded:1};
   }
   assert.equal(action,'adminJournal');
   return {...args,seen:['우럭',...saved],caught:['우럭','광어',...saved],count:129,
    registered:saved,real:['우럭','광어'],master:saved.includes(last)};
  }});
 desk.open(roster,'sanji','journal');
 return {get,writes,events,failOnce:()=>{fail=true}};
}

test('point completion asks first, supports cancellation and updates only the chosen character',async()=>{
 const {get,writes,events}=harness();
 await tick();
 const complete=get('adminComplete');
 complete.onclick();assert.ok(get('adminMarkDialog').open);
 assert.match(get('adminMarkWho').textContent,/테스트.*상디.*갯바위/);
 assert.match(get('adminMarkEffect').textContent,/1종.*2마리/);
 get('adminMarkCancel').onclick();assert.equal(writes.length,0);
 complete.onclick();await get('adminMarkConfirm').onclick();
 assert.equal(writes.length,1);
 const {target,hero,mode,species,location}=writes[0];
 assert.deepEqual({target,hero,mode,species,location},{target:'account',hero:'sanji',mode:'point',species:null,location:'rocks'});
 assert.ok(complete.disabled);assert.deepEqual(events,['account']);
 assert.match(get('adminMeterLabel').textContent,/마스터 달성/);
});
test('a filtered single-species action never expands to a point and reuses its request on retry',async()=>{
 const {get,writes,failOnce}=harness('핏줄피라냐');
 await tick();
 get('adminSpeciesToggle').onclick();
 const search=get('adminSpeciesSearch');search.value='핏줄돌돔';search.oninput();
 const results=get('adminSpeciesList').children;
 assert.equal(results.length,1);
 assert.equal(results[0].children[0].children[0].textContent,'핏줄돌돔');
 results[0].children[1].onclick();failOnce();
 assert.equal(get('adminMarkTitle').textContent,'핏줄돌돔 등록');
 await get('adminMarkConfirm').onclick();
 assert.ok(get('adminMarkDialog').open);
 await get('adminMarkConfirm').onclick();
 assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
 assert.ok(writes[0].requestId);assert.equal(writes[0].mode,'species');assert.equal(writes[0].species,'핏줄피라냐');
 assert.ok(!get('adminComplete').disabled);
});

test('the species list shows discovery status without displaying the source',async()=>{
 const {get}=harness();
 await tick();
 get('adminSpeciesToggle').onclick();
 const descriptions=()=>get('adminSpeciesList').children.map(li=>li.children[0].children[1].textContent);
 assert.deepEqual(descriptions(),['캐릭터 발견 · 계정 발견','캐릭터 미발견 · 계정 발견','캐릭터 미발견 · 계정 미발견']);
 get('adminSpeciesList').children[2].children[1].onclick();
 await get('adminMarkConfirm').onclick();
 assert.equal(descriptions()[2],descriptions()[0]);
 assert.doesNotMatch(source,/관리자 등록/);
});
