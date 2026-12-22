// A button pressed before the app is awake would do nothing. The last such
// press is kept and repeated once the app listens.
let pressed: HTMLElement | null = null;

const remember = (event: MouseEvent) => {
  if (!(event.target instanceof Element)) return;
  pressed = event.target.closest<HTMLElement>('#root button');
};

export function keepEarlyClick() {
  document.addEventListener('click', remember, true);
}

export function repeatEarlyClick() {
  document.removeEventListener('click', remember, true);
  const button = pressed;
  pressed = null;
  if (button?.isConnected) button.click();
}
