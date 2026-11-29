import Banner from '@/app/_components/banner/banner';

import { Experience } from '@/components/home/experience/experience';
import Navigation from '@/app/_components/navigation';
import Projects from './_components/projects/projects';

export default function Landing(): React.JSX.Element {
  return (
    <main className="relative flex flex-col">
      <Navigation />
      <Banner />
      <Projects />
      <Experience />
    </main>
  );
}
