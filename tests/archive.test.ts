import { describe, expect, it } from 'vitest';
import { startRun, submit, type Run } from '../src/engine/game';
import { seedPromptGroups, promptGroupData } from '../src/engine/selector';
import { packGraph, unpackGraph } from '../src/graph/archive';
import { g } from './helpers';

describe('prebuilt archive', () => {
  const copy = unpackGraph(JSON.parse(JSON.stringify(packGraph(g))));
  seedPromptGroups(copy, JSON.parse(JSON.stringify(promptGroupData(g))));

  it('holds every entity and edge', () => {
    expect([...copy.entities.keys()]).toEqual([...g.entities.keys()]);
    expect(copy.edges.length).toBe(g.edges.length);
    for (const id of ['france', 'einstein', 'wd_Q90']) {
      if (g.entities.has(id)) expect(copy.entities.get(id)).toEqual(JSON.parse(JSON.stringify(g.entities.get(id))));
    }
    expect(copy.edges.slice(0, 500)).toEqual(JSON.parse(JSON.stringify(g.edges.slice(0, 500))));
    expect(copy.alias.size).toBe(g.alias.size);
    expect(copy.wikidataIds).toEqual(g.wikidataIds);
  });

  it('plays the same chain from the same seed', () => {
    const chain = (graph: typeof g) => {
      let run: Run = startRun(graph, { mode: 'daily', seed: 'DAILY-2026-12-03', dateKey: '2026-12-03' });
      const asked: string[] = [];
      for (let i = 0; i < 12 && run.active; i++) {
        asked.push(run.active.picked.question.text);
        run = submit(graph, run, graph.entities.get(run.active.picked.viable[0])!.name, 2000).run;
      }
      return asked;
    };
    expect(chain(copy)).toEqual(chain(g));
  });
});
