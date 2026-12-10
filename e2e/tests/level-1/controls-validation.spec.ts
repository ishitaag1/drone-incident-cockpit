import { test, expect, expectNoUnexpectedProblems } from '../../src/support/fixtures.js';
import { api } from '../../src/support/api.js';
import { IncidentPage } from '../../src/pages/incident.js';

/**
 * Level 1 · Functional controls and validation: controls refuse bad input with a visible
 * reason, and refusing changes nothing on the server.
 */
test.describe('L1 · controls and validation', () => {
  test('joining with an empty name is refused and adds nobody @B-02', async ({ crew, cast }) => {
    const { incidentId, people } = await crew('Join validation', ['Asha']);
    const ben = await cast.open('Ben');
    const benView = new IncidentPage(ben, incidentId);
    await benView.open();
    await expect(ben.page.getByTestId('join-form')).toBeVisible();

    ben.log('presses Join without a name');
    await ben.page.getByTestId('join-name').fill('   ');
    await expect(ben.page.getByTestId('join-submit')).toBeDisabled();
    await expect(ben.page.getByTestId('join-form')).toContainText(/name/i);

    const owner = await people[0].actor.tokenFor(incidentId);
    expect((await api.snapshot(incidentId, owner!.token)).participants, 'still only Asha').toHaveLength(1);
    expectNoUnexpectedProblems(ben);
  });

  test('chat send is disabled for an empty message and enabled once there is text @B-12', async ({ crew }) => {
    const { people } = await crew('Chat validation', ['Asha']);
    const { actor, view } = people[0];
    await expect(view.chat.sendButton).toBeDisabled();
    await view.chat.input.fill('   \n  ');
    await expect(view.chat.sendButton, 'whitespace only').toBeDisabled();
    await view.chat.input.fill('Fire spreading east');
    await expect(view.chat.sendButton).toBeEnabled();
    await view.chat.input.fill('');
    await expect(view.chat.sendButton).toBeDisabled();
    await expect(view.chat.messages, 'nothing was sent').toHaveCount(0);
    expectNoUnexpectedProblems(actor);
  });

  test('placing a marker can be cancelled and leaves nothing behind @B-11', async ({ crew }) => {
    const { incidentId, people } = await crew('Marker cancel', ['Asha']);
    const { actor, view } = people[0];
    const page = actor.page;
    await page.getByTestId('marker-place').click();
    await expect(page.getByTestId('marker-placing-hint')).toBeVisible();
    await page.getByTestId('marker-cancel').click();
    await expect(page.getByTestId('marker-placing-hint')).toHaveCount(0);
    await expect(view.markers.rows).toHaveCount(0);
    const s = await actor.tokenFor(incidentId);
    expect((await api.snapshot(incidentId, s!.token)).markers).toHaveLength(0);
    expectNoUnexpectedProblems(actor);
  });

  test('End needs a confirmation; cancelling keeps the incident active @B-04', async ({ crew }) => {
    const { incidentId, people } = await crew('End confirm', ['Asha']);
    const { actor, view } = people[0];
    const page = actor.page;
    await page.getByTestId('incident-end').click();
    await expect(page.getByTestId('incident-end-confirm')).toBeVisible();
    await page.getByTestId('incident-end-cancel').click();
    await expect(page.getByTestId('incident-end-confirm')).toHaveCount(0);
    await expect(view.status).toHaveText('active');
    const s = await actor.tokenFor(incidentId);
    expect((await api.snapshot(incidentId, s!.token)).incident.status).toBe('active');
    expectNoUnexpectedProblems(actor);
  });

  test('an incident id that does not exist shows a clear "not found" page @B-02', async ({ cast }) => {
    const ben = await cast.open('Ben');
    ben.expectRequestFailure(/\/api\/incidents\/does-not-exist/);
    await new IncidentPage(ben, 'does-not-exist').open();
    await expect(ben.page.getByTestId('incident-not-found')).toBeVisible();
    await expect(ben.page.getByTestId('join-form')).toHaveCount(0);
    expectNoUnexpectedProblems(ben);
  });
});
