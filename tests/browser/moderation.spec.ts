import {test,expect} from '@playwright/test';
test('host can change limits, pause and block with feedback',async({page})=>{
 const policy={limit:3,paused:false,blocked:false,pending:0,signedIn:true,isHost:true,participants:[{id:'listener-123',blocked:false}]};
 await page.route('**/api/**',async r=>{
  const path=new URL(r.request().url()).pathname;
  if(path.endsWith('/session'))return r.fulfill({json:{user:{id:'host',name:'Host',email:'host@example.com'}}});
  if(path.endsWith('/settings')){
   if(r.request().method()==='PATCH')Object.assign(policy,r.request().postDataJSON());
   return r.fulfill({json:policy});
  }
  if(path.endsWith('/block')){policy.participants[0].blocked=r.request().method()==='PUT';return r.fulfill({json:{blocked:policy.participants[0].blocked}})}
  if(path.includes('/streams'))return r.fulfill({json:{streams:[{id:"sample-track",title:"Night train",addedBy:"listener-123",createAt:"2026-12-13",upvotes:0,downvotes:0,score:0,vote:"none",smallImg:"/missing.png",bigImg:"/missing.png"}],activeStream:null,isCreator:true}});
  return r.fulfill({json:{}});
 });
 await page.goto('/dashboard');
 await expect(page.getByText('Added by a listener')).toBeVisible();
 await expect(page.getByText('Night train').first()).toBeVisible();
 await page.getByRole('button',{name:'Downvote Night train'}).click();
 await expect(page.getByRole('alert').getByText('Downvote saved.')).toBeVisible();
 await page.getByText('Manage room',{exact:true}).click();
 await page.getByLabel('Tracks per listener').selectOption('2');
 await page.getByRole('button',{name:'Save limit'}).click();
 await expect(page.getByText('2 pending tracks per listener · 20 tracks per room')).toBeVisible();
 await page.getByRole('button',{name:'Pause submissions'}).click();
 await expect(page.getByText('New submissions are paused. Voting remains open.')).toBeVisible();
 await page.getByRole('button',{name:'Block',exact:true}).click();
 await expect(page.getByRole('button',{name:'Unblock',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Unblock',exact:true}).click();
 await page.getByRole('button',{name:'Resume submissions'}).click();
 for(const width of [360,768,1440]){
  await page.setViewportSize({width,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/room-controls-'+width+'.png',fullPage:true});
 }
});
test('sample queue can be voted, advanced and reset',async({page})=>{
 await page.goto('/demo');
 await page.getByRole('button',{name:'Upvote Paper lanterns'}).click();
 await expect(page.getByText('Next up · Paper lanterns')).toBeVisible();
 await page.getByRole('button',{name:'Downvote Paper lanterns'}).click();
 await expect(page.getByRole('alert').getByText(/Downvote saved/)).toBeVisible();
 await page.getByRole('button',{name:'Downvote Paper lanterns'}).click();
 await page.getByRole('button',{name:'Upvote Paper lanterns'}).click();
 await page.getByRole('button',{name:'Advance queue'}).click();
 await expect(page.getByText('Selected · Paper lanterns')).toBeVisible();
 await page.getByRole('button',{name:'Reset demo'}).click();
 await expect(page.getByText('Next up · Midnight train')).toBeVisible();
 for(const width of [390,1440]){
  await page.setViewportSize({width,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/demo-'+width+'.png',fullPage:true});
 }
});
test('landing offers one sign-in action and explains the journey',async({page})=>{
 await page.route('**/api/auth/session',r=>r.fulfill({json:{}}));
 await page.goto('/');
 await expect(page.getByRole('button',{name:'Sign in to host'})).toHaveCount(1);
 await expect(page.getByRole('button',{name:'Sign in',exact:true})).toHaveCount(0);
 await expect(page.getByRole('region',{name:'How Muzy works'})).toBeVisible();
});
test('listener sees a large playback stage before joining',async({page})=>{
 await page.route('**/api/auth/session',r=>r.fulfill({json:{}}));
 const stream={id:'playing-track',extractedId:'dQw4w9WgXcQ',title:'Current track',smallImg:'/missing.png',bigImg:'/missing.png',createAt:'2026-12-13',upvotes:2,downvotes:0,score:2,vote:'none'};
 await page.route('**/api/streams?creatorId=*',r=>r.fulfill({json:{streams:[],activeStream:{stream,streamId:stream.id,playing:true,positionSec:40,updatedAt:new Date().toISOString()},serverNow:new Date().toISOString(),isCreator:false}}));
 await page.goto('/creator/host');
 await expect(page.getByRole('button',{name:'Join playback'})).toBeVisible();
 await expect(page.getByText('Current track').first()).toBeVisible();
 const stage=await page.getByRole('region',{name:'Room player'}).boundingBox();
 expect(stage!.width).toBeGreaterThan(900);
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await expect(page.getByRole('button',{name:'Join playback'})).toBeVisible();
});
