import { renderHook, act } from '@testing-library/react';
import { useGuidedSteps, GUIDED_STEPS } from '../../hooks/useGuidedSteps';

describe('useGuidedSteps', () => {
  it('starts at the first step by default', () => {
    const { result } = renderHook(() => useGuidedSteps());
    expect(result.current.index).toBe(0);
    expect(result.current.step.key).toBe('about');
    expect(result.current.total).toBe(6);
    expect(result.current.isFirst).toBe(true);
    expect(result.current.isLast).toBe(false);
  });

  it('starts at the requested step', () => {
    const { result } = renderHook(() => useGuidedSteps('finish'));
    expect(result.current.step.key).toBe('finish');
    expect(result.current.isLast).toBe(true);
    expect(result.current.visited.size).toBe(0);
  });

  it('moves with next and back, and clamps at both ends', () => {
    const { result } = renderHook(() => useGuidedSteps());
    act(() => result.current.back());
    expect(result.current.index).toBe(0);
    act(() => result.current.next());
    act(() => result.current.next());
    expect(result.current.index).toBe(2);
    act(() => result.current.back());
    expect(result.current.index).toBe(1);
    for (let i = 0; i < 10; i += 1) act(() => result.current.next());
    expect(result.current.index).toBe(5);
  });

  it('ignores a goTo outside the range or not a whole number', () => {
    const { result } = renderHook(() => useGuidedSteps());
    act(() => result.current.goTo(-1));
    act(() => result.current.goTo(6));
    act(() => result.current.goTo(1.5));
    act(() => result.current.goTo(NaN));
    expect(result.current.index).toBe(0);
  });

  it('marks steps as visited when the visitor moves past them', () => {
    const { result } = renderHook(() => useGuidedSteps());
    act(() => result.current.next());
    expect([...result.current.visited]).toEqual([0]);
    act(() => result.current.goTo(4));
    expect([...result.current.visited].sort()).toEqual([0, 1, 2, 3]);
  });

  it('does not clear a tick when going back', () => {
    const { result } = renderHook(() => useGuidedSteps());
    act(() => result.current.goTo(3));
    act(() => result.current.goTo(1));
    expect([...result.current.visited].sort()).toEqual([0, 1, 2]);
    expect(result.current.index).toBe(1);
  });

  it('lists the six steps in order, with only the first and last required', () => {
    expect(GUIDED_STEPS.map(s => s.key)).toEqual(['about', 'summary', 'experience', 'education', 'skills', 'finish']);
    expect(GUIDED_STEPS.filter(s => !s.skippable).map(s => s.key)).toEqual(['about', 'finish']);
  });
});
