import test from 'node:test';
import assert from 'node:assert/strict';
import { pitStopMission, pitStopQuestions } from '../src/data/pitStopQuestions.js';
import { previewPitStopReveal } from '../src/data/pitStopPreviewReveal.js';

test('Pit Stop contains the exact mission and three fixed questions/options', () => {
  assert.equal(pitStopMission, 'I have a plan.');
  assert.deepEqual(pitStopQuestions, [
    {
      id: 'meaning-keeper',
      title: 'Question 1 — The Meaning Keeper',
      prompt: 'Which option keeps the original meaning?',
      options: {
        A: 'I have an idea of what to do.',
        B: 'I need someone to guide me.',
        C: 'I am looking for a new opportunity.',
      },
    },
    {
      id: 'synonym-trap',
      title: 'Question 2 — The Synonym Trap',
      prompt: 'Which version relies mainly on word replacement and keeps almost the same structure?',
      options: {
        A: 'I have a strategy.',
        B: 'A strategy has been made by me.',
        C: 'I know exactly what I should do.',
      },
    },
    {
      id: 'structure-switch',
      title: 'Question 3 — The Structure Switch',
      prompt: 'Which option changes the grammatical structure while preserving the idea?',
      options: {
        A: 'I have a strategy.',
        B: 'A plan is ready with me.',
        C: 'I know what I am going to do.',
      },
    },
  ]);
});

test('answer key and explanations match the fixed reveal content', () => {
  assert.deepEqual(previewPitStopReveal, [
    { questionId: 'meaning-keeper', correctOption: 'A', explanation: 'Meaning secured! Both sentences express having an intended course of action.' },
    { questionId: 'synonym-trap', correctOption: 'A', explanation: "Trap spotted! 'Plan' changes to 'strategy' while the sentence structure stays almost the same." },
    { questionId: 'structure-switch', correctOption: 'C', explanation: 'Excellent transformation! The sentence structure changes while preserving the idea of having a plan.' },
  ]);
});
