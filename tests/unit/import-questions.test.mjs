import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { parseQuestionsCsv } from '../../scripts/import-questions.mjs';

const exampleFile = new URL('../../supabase/seed/questions.example.csv', import.meta.url);
const example = await readFile(exampleFile, 'utf8');

describe('Import CSV des questions', () => {
  it('valide les trois formats et prépare des corrections typées', () => {
    const [mcq, estimate, rapid] = parseQuestionsCsv(`\uFEFF${example}`);
    expect(mcq).toMatchObject({
      format: 'mcq',
      editorial_status: 'draft',
      options: ['Tennis', 'Badminton', 'Tennis de table', 'Squash'],
      correct_option: 1,
      correct_value: null,
    });
    expect(estimate).toMatchObject({
      format: 'estimate',
      editorial_status: 'review',
      options: null,
      correct_value: '8',
      tolerance: '4',
    });
    expect(rapid).toMatchObject({
      format: 'rapid',
      editorial_status: 'draft',
      correct_boolean: true,
    });
  });

  it('préserve les décimales sans les arrondir en nombres JavaScript', () => {
    const precise = example.replace(',,8,4,,', ',,9007199254740993,0.250,,');
    expect(parseQuestionsCsv(precise)[1]).toMatchObject({
      correct_value: '9007199254740993',
      tolerance: '0.250',
    });
  });

  it.each([
    ['une tolérance de zéro', ',,8,4,,', ',,8,0,,', /Ligne 3.*tolerance/],
    ['une tolérance infinie', ',,8,4,,', ',,8,1e400,,', /Ligne 3.*tolerance/],
    ['un index hors limites', ',Squash,1', ',Squash,4', /Ligne 2.*correct_option/],
    ['des options jumelles', ',Squash,1', ',téNnis,1', /Ligne 2.*distinctes/],
    [
      'une URL non HTTPS',
      'https://www.olympics.com',
      'http://www.olympics.com',
      /Ligne 2.*source_url/,
    ],
    ['une publication par CSV', ',draft\n', ',validated\n', /Ligne 2.*editorial_status/],
    ['un identifiant dupliqué', 'example-estimate,', 'example-mcq,', /Ligne 3.*double/],
    [
      'un énoncé dupliqué entre catégories',
      'Quel est le numéro atomique de l’oxygène ?',
      'Quel SPORT se joue avec un volant!!!',
      /Ligne 3.*double/,
    ],
  ])('refuse %s', (_description, before, after, issue) => {
    expect(() => parseQuestionsCsv(example.replace(before, after))).toThrow(issue);
  });

  it('signale un fichier sans question ou sans colonnes requises', () => {
    expect(() => parseQuestionsCsv(example.split('\n')[0])).toThrow('aucune question');
    expect(() => parseQuestionsCsv('id,prompt\nfoo,Test')).toThrow('Colonnes CSV requises');
  });
});
