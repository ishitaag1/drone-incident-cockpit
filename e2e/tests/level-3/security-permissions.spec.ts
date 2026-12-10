import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api, refusal } from '../../src/support/api.js';
import { IncidentPage } from '../../src/pages/incident.js';

/**
 * Level 3 · Security and permissions within the approved simple model (A1: name-only join,
 * per-tab token; A3: any participant may end). Checked both in the UI and against the API
 * directly, because a hidden button is not a permission check.
 */
test.describe('L3 · security and permissions', () => {
  test('without joining you see nothing of an incident, and its API refuses you @B-20', async ({ crew, cast }) => {
    const { incidentId, get } = await crew('Outsider', ['Asha']);
    await get('Asha').view.chat.send('Internal: casualty count 2');
    const eve = await cast.open('Eve');
    await new IncidentPage(eve, incidentId).open();
    await expect(eve.page.getByTestId('join-form')).toBeVisible();
    await expect(eve.page.getByTestId('chat-panel')).toHaveCount(0);
    await expect(eve.page.getByText('casualty count')).toHaveCount(0);

    expect(await refusal(api.snapshot(incidentId, '')), 'no token').toBe(401);
    expect(await refusal(api.snapshot(incidentId, 'made-up-token')), 'invented token').toBe(401);
    expect(await refusal(api.events(incidentId, 'made-up-token')), 'history with invented token').toBe(401);
    expect(await refusal(api.postMessage(incidentId, undefined, 'spoof')), 'post without token').toBe(401);
    expectNoUnexpectedProblems(eve);
  });

  test('a token for one incident opens nothing in another @B-20', async ({ crew }) => {
    const a = await crew('Isolation A', ['Asha']);
    const b = await crew('Isolation B', ['Dan']);
    const danToken = (await b.get('Dan').actor.tokenFor(b.incidentId))!.token;
    expect(await refusal(api.snapshot(a.incidentId, danToken))).toBe(401);
    expect(await refusal(api.postMessage(a.incidentId, danToken, 'cross-post'))).toBe(401);
    expect(await refusal(api.addMarker(a.incidentId, danToken, 18.56, 73.69))).toBe(401);
    const ashaToken = (await a.get('Asha').actor.tokenFor(a.incidentId))!.token;
    expect((await api.snapshot(a.incidentId, ashaToken)).messages.map((m) => m.text)).not.toContain('cross-post');
  });

  test('after leaving, a person can no longer post @B-03 @B-20', async ({ crew }) => {
    const { incidentId, get } = await crew('Left', ['Asha', 'Ben']);
    const ben = get('Ben');
    const benToken = (await ben.actor.tokenFor(incidentId))!.token;
    await ben.view.leave();
    await expect(get('Asha').view.presentCount).toHaveText('1 present');
    expect(await refusal(api.postMessage(incidentId, benToken, 'after leaving')), 'post after leaving').toBe(403);
    expect(await refusal(api.addMarker(incidentId, benToken, 18.56, 73.69)), 'marker after leaving').toBe(403);
    expectNoUnexpectedProblems(ben.actor);
  });

  test('once ended, nobody can post and the page is read-only for everyone @B-04 @B-16', async ({ crew }) => {
    const { incidentId, get } = await crew('Ended', ['Asha', 'Ben']);
    await get('Asha').view.end();
    const ben = get('Ben');
    await expect(ben.view.status).toHaveText('ended');
    await expect(ben.view.chat.input).toHaveCount(0);
    await expect(ben.actor.page.getByTestId('marker-place')).toHaveCount(0);
    const benToken = (await ben.actor.tokenFor(incidentId))!.token;
    expect(await refusal(api.postMessage(incidentId, benToken, 'too late'))).toBe(409);
    expect(await refusal(api.addMarker(incidentId, benToken, 18.56, 73.69))).toBe(409);
    expectNoUnexpectedProblems(get('Asha').actor, ben.actor);
  });
});
