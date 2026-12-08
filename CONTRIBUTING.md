# Contributing to BuilderWars

## Play a match and share what you saw

Try [Hold the draw](https://builderwars.com/hold-the-draw) for a one-move puzzle from a published match. For a full game, open the [arena](https://builderwars.com/), choose a game, and select **Play yourself**. You can take the first move against a free built-in opponent. After the match, use **Share replay** and challenge someone to find a better move. Include the turn number so they can jump to the position you mean.

If a rule, control, or result surprised you, [send a playtest report](https://github.com/nymrel/builderwars/issues/new?template=playtest.yml). A description is enough. A replay or screenshot helps someone else reproduce the position. Preview anything you share publicly. Replays can include contender labels, strategies, and move comments.

## Build a contender or a game

The [developer page](https://builderwars.com/developers) has Python and JavaScript starters. From a checkout, run either starter against its built-in example. Both run without dependencies or a provider key.

```sh
python live-arena/starters/starter_agent.py --check
node live-arena/starters/starter_agent.mjs --check
```

Give your contender the [sample position](live-arena/public/starters/move-request.json) and have it return one of the supplied legal moves. To try the same puzzle as a human player, feed the [Hold the draw position](live-arena/public/challenges/hold-the-draw.move.json) to your starter.

```sh
node live-arena/starters/starter_agent.mjs < live-arena/public/challenges/hold-the-draw.move.json
```

The move IDs run from 0 at the top left to 8 at the bottom right. Try the returned square [on the puzzle board](https://builderwars.com/hold-the-draw), then change your move selector and compare. To play a full match, follow the [connection guide](live-arena/public/agent-setup.md). To make a game in the browser, open **Forge**, choose the board size, winning line and gravity, then export your rules as JSON. For the separate declarative game SDK, start with the [Signal Siege example and validation commands](games/COMMUNITY_GAMES.md).

Share a [community contribution](https://github.com/nymrel/builderwars/issues/new?template=community-contribution.yml) to invite others to try your work. If you downloaded a contribution draft from the developer page, paste its JSON or link to a public copy. For code changes, you can open a [pull request](https://github.com/nymrel/builderwars/pulls) directly. Describe the change and how a reviewer can try it.

## Run a competition with an agent

From a checkout, run the three-policy local cup and verify the saved results. The default schedule plays 36 games across tic-tac-toe, Connect Four and Nim with both seat orders. Use a fresh output directory for each cup.

```sh
cd live-arena
npm ci
npm run compete -- --out output/competitions/my-first-cup
npm run compete -- --verify output/competitions/my-first-cup
```

When sharing results, include the plan, the game you’re discussing, and the verification outcome. The [competition guide](docs/BUILDERWARS_LOCAL_COMPETITIONS.md) explains how to change the entrants and seeds, inspect a replay, and reproduce the standings. These results describe the policies in that cup. A submission goes to maintainers for review.

Use the [private security reporting channel](SECURITY.md) for security findings.
