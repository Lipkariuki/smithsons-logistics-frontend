// Real local API + disposable PostgreSQL, with provider mocked in the fixture.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const base='http://localhost:8069', api='http://localhost:8073';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const results=[];
try {
 const context=await browser.newContext(),page=await context.newPage();
 await context.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 async function login(){
  await page.goto(base+'/login');
  await page.getByPlaceholder('Phone',{exact:true}).fill('0722760992');
  await page.getByPlaceholder('Password',{exact:true}).fill('synthetic-browser-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL('**/admin/dashboard');
 }
 await login();await page.goto(base+'/admin/users');
 const card=page.getByRole('region',{name:'Recovery phone verification'});
 await card.getByRole('button',{name:'Send phone verification code',exact:true}).waitFor();
 assert.equal((await(await fetch(api+'/synthetic-check')).json()).sms_count,0);
 results.push('Existing password login works; approved owner sees verification card without an automatic SMS');
 await card.getByRole('button',{name:'Send phone verification code',exact:true}).click();
 await card.getByLabel('Phone verification code').waitFor();
 assert.equal(await card.getByRole('button',{name:/Resend phone verification code/}).isDisabled(),true);
 const code=(await(await fetch(api+'/synthetic-code')).json()).code;
 await card.getByLabel('Phone verification code').fill(code==='111111'?'222222':'111111');
 await card.getByRole('button',{name:'Verify recovery phone',exact:true}).click();await card.getByRole('alert').waitFor();
 await card.getByLabel('Phone verification code').fill(code);
 await card.getByRole('button',{name:'Verify recovery phone',exact:true}).click();
 await card.getByText(/Phone verified. Password recovery becomes eligible at/).waitFor();
 assert.equal((await(await fetch(api+'/synthetic-check')).json()).sms_count,1);
 results.push('Wrong code rejected; correct purpose-specific SMS starts cooling; resend cooldown shown');
 await page.reload();await card.getByText(/Phone verified. Password recovery becomes eligible at/).waitFor();
 assert.equal(await card.getByRole('button',{name:'Send phone verification code',exact:true}).count(),0);
 results.push('Verified/cooling state survives refresh; no second enrollment code can be requested');
 await page.getByRole('button',{name:'Logout',exact:true}).click();await page.waitForURL('**/login');
 await login();
 assert.equal((await(await fetch(api+'/synthetic-check')).json()).sms_count,1);
 results.push('Password unchanged and login OTP remains disabled after phone verification');
 await context.close();console.log(JSON.stringify({passed:results.length,results},null,2));
} finally {await browser.close();}
