// Real local APIs and disposable PostgreSQL; provider sends are mocked in the fixture.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium }=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const base='http://localhost:8069',api='http://localhost:8073';
const results=[];
try {
 async function session(phone,home){
  const context=await browser.newContext(),page=await context.newPage();
  await context.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  await page.goto(base+'/login');await page.getByPlaceholder('Phone',{exact:true}).fill(phone);await page.getByPlaceholder('Password',{exact:true}).fill('synthetic-browser-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL('**'+home);
  return {context,page};
 }
 const admin=await session('0722760992','/admin/dashboard');await admin.page.goto(base+'/admin/users');
 const ownerRow=admin.page.getByRole('row').filter({hasText:'Synthetic owner'});
 await ownerRow.getByRole('button',{name:'Verify Phone',exact:true}).waitFor();
 const response=admin.page.waitForResponse(r=>r.url().endsWith('/users/2/phone-verification')&&r.request().method()==='POST');
 await ownerRow.getByRole('button',{name:'Verify Phone',exact:true}).click();
 const initiation=await response;assert.equal(initiation.status(),202);
 const body=await initiation.json();assert.equal(Object.hasOwn(body,'code'),false);assert.equal(Object.hasOwn(body,'browser_token'),false);
 await ownerRow.getByText('SMS Sent',{exact:true}).waitFor();
 assert.equal(await admin.page.getByLabel('Your phone verification code').count(),0);
 assert.equal(await ownerRow.getByRole('button',{name:'Resend Code',exact:true}).isDisabled(),true);
 results.push('Admin initiates from Users, sees SMS Sent/cooldown, receives no OTP or recipient browser credential');
 const owner=await session('0700000002','/partner/dashboard');
 await owner.page.getByRole('button',{name:'Enter verification code',exact:true}).click();
 const code=(await(await fetch(api+'/synthetic-code')).json()).code;
 const card=owner.page.getByRole('region',{name:'Verify your registered phone'});
 await card.getByLabel('Your phone verification code').fill(code==='111111'?'222222':'111111');
 await card.getByRole('button',{name:'Verify my phone',exact:true}).click();await card.getByRole('alert').waitFor();
 await card.getByLabel('Your phone verification code').fill(code);await card.getByRole('button',{name:'Verify my phone',exact:true}).click();
 await card.getByText(/Phone verified. Recovery becomes eligible at/).waitFor();
 results.push('Recipient verifies only within their own authenticated session; wrong code rejected and correct code starts cooling');
 await ownerRow.getByText('Cooling Period',{exact:true}).waitFor({timeout:15000});
 await admin.page.reload();await ownerRow.getByText('Cooling Period',{exact:true}).waitFor();
 assert.equal(await ownerRow.getByRole('button',{name:'Verify Phone',exact:true}).isDisabled(),true);
 results.push('Admin sees persisted Verified phone/Cooling Period and cannot restart verification');
 await owner.page.reload();await owner.page.getByText('Welcome back, Synthetic owner!').waitFor();
 assert.equal(await owner.page.getByLabel('Your phone verification code').count(),0);
 assert.equal((await(await fetch(api+'/synthetic-check')).json()).sms_count,1);
 results.push('Refresh preserves completed proof without extra SMS or password changes');
 await owner.context.close();await admin.context.close();
 // Driver authentication/route access still works without login OTP.
 const driver=await session('0700000003','/driver/home');await driver.page.getByText('Welcome, Driver!').waitFor();
 results.push('Existing driver login and home remain available');await driver.context.close();
 console.log(JSON.stringify({passed:results.length,results},null,2));
} finally {await browser.close();}
