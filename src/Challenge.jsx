import React from 'react';

export default function Challenge() {
  return (
    <section aria-labelledby="challenge-title">
      <div className="section-head">
        <div className="section-index">07</div>
        <div>
          <div className="eyebrow">The Lab - interactive challenge</div>
          <h2 id="challenge-title">Keep Sam asleep until morning</h2>
          <p className="lead">
            Protect Sam's nerves through the night. Hire guards, manage fatigue,
            and respond to changing pain signals.
          </p>
        </div>
      </div>
      <div className="nerve-game-shell">
        <iframe
          className="nerve-game"
          src="/nerve_keeper.html"
          title="Nerve Keeper game"
          loading="lazy"
          allow="autoplay"
        />
      </div>
    </section>
  );
}
