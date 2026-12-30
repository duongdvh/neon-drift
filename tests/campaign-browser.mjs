import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=process.env.GAME_BASE_URL||"http://127.0.0.1:8000";
const browser=await chromium.launch({headless:true});
try{
 for(const size of [{width:1440,height:900},{width:800,height:900},{width:390,height:844},{width:320,height:700}]){
  const context=await browser.newContext({viewport:size,reducedMotion:"reduce"});
  const page=await context.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/campaign.html",{waitUntil:"domcontentloaded"});
  await page.locator("#stage-grid .stage").first().waitFor();
  assert.equal(await page.locator("#world-tabs button").count(),6);
  assert.equal(await page.locator("#stage-grid .stage").count(),3);
  assert.equal(await page.locator("#upgrade-list .upgrade-card").count(),4);
  assert.equal(await page.locator("#stage-grid .stage").first().isEnabled(),true);
  assert.equal(await page.locator("#stage-grid .stage").nth(1).isEnabled(),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"horizontal overflow "+size.width);
  await page.locator("#help-button").click();
  assert.equal(await page.locator("#help-dialog").isVisible(),true);
  await page.locator("#help-done").click();
  await page.locator("#auto-fire").check();
  await page.locator("#launch-button").click();
  await page.waitForFunction(()=>window.neonCampaignDebug?.().phase==="playing");
  await page.waitForTimeout(850);
  assert.ok((await page.evaluate(()=>window.neonCampaignDebug().shots))>0,"auto fire");
  await page.waitForFunction(()=>window.neonCampaignDebug().wave>=1);
  await page.locator("#nova-button").click();
  assert.match(await page.locator("#nova-count").textContent(),/1/);
  await page.locator("#pause-button").click();
  assert.equal(await page.locator("#pause-panel").isVisible(),true);
  await page.locator("#resume-button").click();
  assert.equal(await page.locator("#pause-panel").isVisible(),false);
  await page.locator("#sound-toggle").click();
  assert.equal(await page.locator("#sound-toggle").getAttribute("aria-pressed"),"true");
  assert.deepEqual(errors,[],"campaign JS errors "+size.width);
  await context.close();
  console.log("PASS campaign browser "+size.width+"px");
 }
}finally{await browser.close();}
