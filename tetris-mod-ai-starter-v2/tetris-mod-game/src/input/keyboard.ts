import { GameCommand } from '../types/game';

export function bindKeyboardInput(dispatch: (cmd: GameCommand) => void): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(
        e.code
      )
    ) {
      e.preventDefault();
    }

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        dispatch({ type: 'MOVE', dx: -1 });
        break;
      case 'ArrowRight':
      case 'KeyD':
        dispatch({ type: 'MOVE', dx: 1 });
        break;
      case 'ArrowUp':
      case 'KeyX':
        dispatch({ type: 'ROTATE', dir: 1 });
        break;
      case 'KeyZ':
        dispatch({ type: 'ROTATE', dir: -1 });
        break;
      case 'ArrowDown':
      case 'KeyS':
        dispatch({ type: 'SOFT_DROP', active: true });
        break;
      case 'Space':
        if (!e.repeat) dispatch({ type: 'HARD_DROP' });
        break;
      case 'KeyC':
      case 'ShiftLeft':
      case 'ShiftRight':
        if (!e.repeat) dispatch({ type: 'HOLD' });
        break;
      case 'KeyP':
        if (!e.repeat) dispatch({ type: 'PAUSE_TOGGLE' });
        break;
      case 'KeyR':
        if (!e.repeat) dispatch({ type: 'RESTART' });
        break;
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      dispatch({ type: 'SOFT_DROP', active: false });
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}
