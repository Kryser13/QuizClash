import { expect, test } from '@playwright/test';

test('accueil mobile et partie Solo complète avec reprise et résultat persistant', async ({
  page,
}) => {
  await page.goto('/');
  const solo = page.getByRole('link', { name: /jouer solo/i });
  await expect(solo).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await solo.click();
  await page.getByTestId('solo-category').filter({ hasText: 'Sciences' }).click();

  const question = page.getByTestId('quiz-question');
  const answers = page.getByTestId('answer-option');
  await expect(question).toBeVisible();
  const firstQuestion = await question.textContent();
  await page.reload();
  await expect(question).toHaveText(firstQuestion ?? '');

  const prompts = new Set<string>();
  for (let position = 1; position <= 10; position += 1) {
    await expect(question).toBeVisible();
    const prompt = (await question.innerText()).trim();
    expect(prompt).not.toBe('');
    expect(prompts.has(prompt)).toBe(false);
    prompts.add(prompt);
    await expect(answers).toHaveCount(4);
    await answers.first().click();
    const submit = page.getByRole('button', {
      name: position < 10 ? 'Question suivante' : 'Voir mon résultat',
      exact: true,
    });
    await expect(submit).toBeVisible();
    await submit.click();
    if (position < 10) await expect(question).not.toHaveText(prompt);
  }

  const result = page.getByTestId('solo-result');
  await expect(result).toBeVisible();
  await expect(result.getByText(/record/i).first()).toBeVisible();
  const savedResult = await result.innerText();
  await page.reload();
  await expect(result).toHaveText(savedResult, { useInnerText: true });
});

test('une soumission interrompue peut être retentée', async ({ page }) => {
  await page.goto('/solo');
  await page.getByTestId('solo-category').filter({ hasText: 'Histoire' }).click();
  const question = page.getByTestId('quiz-question');
  const firstAnswer = page.getByTestId('answer-option').first();
  await expect(question).toBeVisible();

  await page.route('**/rest/v1/rpc/solo_answer', (route) => route.abort('failed'), { times: 1 });
  await firstAnswer.click();
  const retry = page.getByRole('button', { name: /réessayer/i });
  await expect(retry).toBeVisible();
  await retry.click();
  await expect(page.getByRole('button', { name: 'Question suivante' })).toBeVisible();
});
