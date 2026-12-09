import { Heading } from '@var-ui/react';
import { useWebSocket } from '../../../context/WebSocketContext';
import { page } from '../admin.styles';
import { PreviewCard } from '../Preview';
import { DurationCard, LoadingCards, PlayingCard } from '../SlideshowCards';

/** What the frame shows: a preview of the screen, which photos play, and for how long. */
function DisplayPage() {
  const { hasData } = useWebSocket();
  return (
    <section className={page.display} aria-labelledby="display-heading">
      <Heading level={2} size="lg" id="display-heading">
        Display
      </Heading>
      {hasData ? (
        <>
          <PreviewCard />
          <div className={page.stack}>
            <PlayingCard />
            <DurationCard />
          </div>
        </>
      ) : (
        <>
          <LoadingCards titles={['On the frame now']} />
          <LoadingCards titles={['What’s playing', 'Time per photo']} />
        </>
      )}
    </section>
  );
}

export default DisplayPage;
