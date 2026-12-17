import { expect, it, vi } from 'vitest';

const lock = { locked: false };
let buttons: { text: string; onPress(): void }[] = [];
vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Alert: { alert: (_title: string, _message: string, given: typeof buttons) => void (buttons = given) },
}));
vi.mock('@/store/appLock', () => ({ lockState: () => lock }));

it('takes a yes only while the app is open: the question stays above the lock screen', async () => {
  const { confirm } = await import('./confirm');
  const open = confirm('Title', 'Body', 'Yes', 'No');
  buttons[1]!.onPress();
  expect(await open).toBe(true);
  const left = confirm('Title', 'Body', 'Yes', 'No');
  lock.locked = true;
  buttons[1]!.onPress();
  expect(await left).toBe(false);
});
