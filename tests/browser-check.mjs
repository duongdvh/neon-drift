import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=process.env.GAME_BASE_URL||"http://127.0.0.1:8000";
const browser=await chromium.launch({headless:true});
try{
  for(const size of [{width:1440,height:900},{width:800,height:900},{width:390,height:844},{width:320,height:750}]){
    const context=await browser.newContext({viewport:size,reducedMotion:"reduce"});
    const page=await context.newPage();
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(base,{waitUntil:"domcontentloaded"});
    await page.locator("#mode-grid button").first().waitFor();
    assert.equal(await page.locator(".mode-choice").count(),3);
    assert.equal(await page.locator(".achievement").count(),4);
    assert.equal(await page.locator("#start-button").isVisible(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"horizontal overflow "+size.width);
    await page.locator('[data-mode="sprint"]').click();
    assert.equal(await page.locator('[data-mode="sprint"]').getAttribute("aria-pressed"),"true");
    await page.locator("#start-button").click();
    assert.equal(await page.locator("#overlay").isVisible(),false);
    await page.waitForTimeout(700);
    const t=await page.locator("#time").textContent();
    assert.notEqual(t,"00:00");
    await page.locator("#pause-button").click();
    assert.equal(await page.locator("#pause-badge").isVisible(),true);
    await page.locator("#resume-button").click();
    assert.equal(await page.locator("#pause-badge").isVisible(),false);
    await page.locator("#pause-button").click();
    await page.locator("#quit-button").click();
    assert.equal(await page.locator("#overlay").isVisible(),true);
    await page.locator("#how-button").click();
    assert.equal(await page.locator("#help-dialog").isVisible(),true);
    await page.locator("#help-confirm").click();
    assert.equal(await page.locator("#help-dialog").isVisible(),false);
    assert.deepEqual(errors,[],"browser errors at "+size.width);
    await context.close();
    console.log("PASS browser viewport "+size.width+"x"+size.height);
  }
}finally{await browser.close();}
