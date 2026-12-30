import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=process.env.GAME_BASE_URL||"http://127.0.0.1:8000";
const browser=await chromium.launch({headless:true});
try {
  const sizes=[{width:1440,height:900},{width:800,height:900},{width:390,height:844},{width:320,height:700}];
  for(const size of sizes){
    const context=await browser.newContext({viewport:size,reducedMotion:"reduce"});
    const host=await context.newPage();
    const guest=await context.newPage();
    const errors=[];
    host.on("pageerror",e=>errors.push(e.message));
    guest.on("pageerror",e=>errors.push(e.message));
    await host.goto(base+"/multiplayer.html",{waitUntil:"domcontentloaded"});
    await guest.goto(base+"/multiplayer.html",{waitUntil:"domcontentloaded"});
    assert.equal(await host.locator(".map-card").count(),4);
    assert.equal(await host.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"Host horizontal overflow "+size.width);
    await host.locator("#pilot-name").fill("Captain");
    await guest.locator("#pilot-name").fill("Wingman");
    await host.locator("#create-room").click();
    await host.locator("#room-code").waitFor();
    await host.waitForFunction(()=>document.querySelector("#room-code").textContent.length===6);
    const code=(await host.locator("#room-code").textContent()).trim();
    assert.match(code,/^[A-Z2-9]{6}$/);
    await guest.locator("#join-code").fill(code);
    await guest.locator("#join-room").click();
    await guest.waitForFunction(()=>document.querySelector("#room-controls").classList.contains("hidden")===false);
    await host.locator("#map-select").selectOption("inferno");
    await host.locator("#mode-select").selectOption("race");
    await host.locator(".player-item").nth(1).waitFor();
    assert.equal(await host.locator(".player-item").count(),2);
    await host.locator("#ready-button").click();
    await guest.locator("#ready-button").click();
    await host.locator("#start-match").waitFor();
    await host.locator("#start-match").click();
    await host.waitForFunction(()=>document.querySelector("#game-status").textContent.includes("ĐANG BAY"),{timeout:8000});
    await guest.waitForFunction(()=>document.querySelector("#game-status").textContent.includes("ĐANG BAY"),{timeout:8000});
    await host.waitForTimeout(600);
    const state=await host.locator("#hud-time").textContent();
    assert.notEqual(state,"02:00");
    await host.locator("#chat-text").fill("Good luck!");
    await host.locator("#chat-send").click();
    await guest.locator(".message").last().waitFor();
    assert.match(await guest.locator(".message").last().textContent(),/Good luck!/);
    assert.deepEqual(errors,[],"Browser console errors");
    await host.close();await guest.close();await context.close();
    console.log("PASS multiplayer two real WebSocket browser clients "+size.width+"px");
  }
} finally {await browser.close();}
