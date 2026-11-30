import { Navbar } from '../components/Navbar';
import { Hero } from '../components/Hero';
import { Philosophy } from '../components/Philosophy';
import { Pricing } from '../components/Pricing';
import { Rooms } from '../components/Rooms';
import { Experience } from '../components/Experience';
import { Booking } from '../components/Booking';
import { Recruit } from '../components/Recruit';
import { Trust } from '../components/Trust';
import { FAQ } from '../components/FAQ';
import { Footer } from '../components/Footer';
import { MastersTeaser } from '../components/MastersTeaser';
import { StickyBookCta } from '../components/StickyBookCta';

export function HomePage() {
  return (
    <>
      <StickyBookCta />
      <Navbar />
      <main>
        <Hero />
        <Philosophy />
        <Pricing />
        <Rooms />
        <MastersTeaser />
        <Experience />
        <Booking />
        <Recruit />
        <Trust />
        <FAQ />
      </main>
      <Footer />
    </>
  );
}
