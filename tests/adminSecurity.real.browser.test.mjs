// Run with tests/serve_admin_security_fixture.py. Provider is mocked; no production requests.
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const base=process.env.FRONTEND_TEST_URL || 'http://localhost:8069', api=process.env.SECURITY_API_TEST_URL || 'http://localhost:8073';
if (![base,api].every(value=>['localhost','127.0.0.1'].includes(new URL(value).hostname))) throw Error('Synthetic local security fixture only');
const results=[];
const baseline=(await(await fetch(api+'/synthetic-check')).json()).sms_count;
try {
 const context=await browser.newContext();const page=await context.newPage();
 await page.goto(base+'/login');await page.getByPlaceholder('Phone',{exact:true}).fill('0722760992');await page.getByPlaceholder('Password',{exact:true}).fill('synthetic-browser-password');
 await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByLabel('Six-digit code').waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('token')),null);
 assert.equal(await page.getByRole('button',{name:/Resend code/}).isDisabled(),true);
 results.push('No admin token before OTP; resend cooldown visible');
 const code=(await (await fetch(api+'/synthetic-code')).json()).code;
 await page.getByLabel('Six-digit code').fill(code==='111111'?'222222':'111111');await page.getByRole('button',{name:'Verify code',exact:true}).click();await page.getByRole('alert').waitFor();
 await page.getByLabel('Six-digit code').fill(code);await page.getByRole('button',{name:'Verify code',exact:true}).click();await page.waitForURL('**/admin/dashboard');await page.getByRole('button',{name:'Logout',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('token')),null);
 const cookies=await context.cookies(api+"/auth/session");assert.ok(cookies.some(x=>x.name==='smithsons_session'&&x.httpOnly));
 results.push('Correct OTP authenticates; trusted credential HttpOnly; access JWT absent from localStorage');
 await page.reload();await page.getByRole('button',{name:'Logout',exact:true}).waitFor();assert.equal((await(await fetch(api+'/synthetic-check')).json()).sms_count,baseline+1);
 results.push('Page refresh restores trusted session without another SMS');
 await page.clock.install();await page.clock.fastForward(13*60*60*1000);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.getByRole('button',{name:'Logout',exact:true}).waitFor();assert.ok(page.url().endsWith('/admin/dashboard'));results.push('Trusted admin is not forced into daily OTP by the legacy idle timer');
 const other=await browser.newContext();const otherPage=await other.newPage();await otherPage.goto(base+'/admin/dashboard');await otherPage.waitForURL('**/login');
 results.push('Separate browser cannot enter admin pages');await other.close();
 await page.getByRole('button',{name:'Logout',exact:true}).click();await page.waitForURL('**/login');await page.goto(base+'/admin/dashboard');await page.waitForURL('**/login');
 results.push('Logout revokes trusted browser and protected navigation redirects once');
 await context.close();
 for(const [phone,home] of [['0700000002','/partner/dashboard'],['0700000003','/driver/home']]){
  const c=await browser.newContext(),p=await c.newPage();await p.goto(base+'/login');await p.getByPlaceholder('Phone',{exact:true}).fill(phone);await p.getByPlaceholder('Password',{exact:true}).fill('synthetic-browser-password');await p.getByRole('button',{name:'Sign in',exact:true}).click();await p.waitForURL('**'+home);await p.goto(base+'/admin/users');await p.waitForURL('**'+home);results.push(home+' legacy login and admin-route denial preserved');await c.close();
 }
 console.log(JSON.stringify({passed:results.length,results},null,2));
}finally{await browser.close();}
