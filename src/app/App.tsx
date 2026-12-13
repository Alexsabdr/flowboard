import { useRoute } from '@/lib/route';
import { useScheme } from '@/lib/scheme';
import { BoardScreen } from '@/screens/BoardScreen';
import { Boards } from '@/screens/Boards';

export function App() {
  const route = useRoute();
  const [scheme, setScheme] = useScheme();
  return route.name === 'board' ? (
    // a key, so moving between boards starts each one from scratch
    <BoardScreen key={route.id} id={route.id} scheme={scheme} setScheme={setScheme} />
  ) : (
    <Boards scheme={scheme} setScheme={setScheme} />
  );
}
