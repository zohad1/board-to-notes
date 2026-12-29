import { useEffect, useState, useSyncExternalStore } from 'react';
import Film from './features/film/Film.tsx';
import Home from './features/home/Home.tsx';
import LessonPage from './features/lesson/LessonPage.tsx';

const listen = (change: () => void) => {
  addEventListener('hashchange', change);
  return () => removeEventListener('hashchange', change);
};

export default function App() {
  const route = useSyncExternalStore(listen, () => location.hash);
  const [file, setFile] = useState<File | null>(null);
  // A new page starts at its top.
  useEffect(() => {
    scrollTo(0, 0);
  }, [route]);

  const useVideo = (video: File) => {
    setFile(video);
    location.hash = '#/video';
  };
  if (route.startsWith('#/lesson/')) {
    return <LessonPage key={route} id={route.slice('#/lesson/'.length)} />;
  }
  if (route === '#/film') return <Film key="camera" what="camera" />;
  if (route === '#/sample') return <Film key="sample" what="sample" />;
  if (route === '#/video' && file) return <Film key={file.name} what={file} />;
  return <Home onVideo={useVideo} />;
}
