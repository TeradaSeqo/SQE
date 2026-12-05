# Two independent Math pairs — shared Value sources

Open `01-two-math-examples.gridrecipe.json` using **File → Open…**.

Math nodes calculate independently: a Math node with its own inputs works even when it is alone, outside any Flow chain, Canvas node, or Output. Flow connections order operations when they are present; Output is optional and aggregates only chains explicitly connected to it. The Canvas node is also optional. Without one, the page is hidden in Preview. Divider applies the dynamic upper-bound check only when its numeric Value dependency chain actually uses a Canvas width or height output; disconnecting that dependency removes the bound again.

The graph contains two independent open Flow chains, each with **two Math nodes and one Divider**. It has no Canvas or Output node. Both pairs share one set of Value sources: `8` and `2`. The Value wires only supply numeric inputs; they do not connect the pairs' Math nodes to each other.

All four Math nodes use `SUBTRACT`:
- Math A: `8 - 2 = 6`
- Math B: `2 - 8 = -6`

Only Flow order is reversed:
- Pair 1: `Math A → Math B → Divider`; Divider reads Math B and receives `-6`. The Math result remains valid, while the Divider shows a range error because a canvas coordinate cannot be negative.
- Pair 2: `Math B → Math A → Divider`; Divider reads Math A and receives `6`, which is a valid coordinate.

The first Divider displays a range error and produces no line because it receives `-6`; the second Divider succeeds with the value `6`. The Math outputs remain visible as `6` and `-6`. Negative numbers are valid Math results, but Divider coordinates cannot be negative. When a Divider's numeric Value chain depends on Canvas, it also checks the relevant dynamic dimension (width for vertical, height for horizontal). Removing the Canvas Value link removes that upper-bound check.


## Graph mechanics demonstration

Open `02-cycles-order-and-flow-join.gridrecipe.json` using **File → Open…**.

This compact graph demonstrates three behaviors in one recipe:

- **Value cycle:** the two lower Math nodes reference each other. The cycle-closing wire is highlighted as an error and ignored during calculation; the first Math uses its fallback input.
- **Flow order changes results:** the first pair evaluates `8 - 2 = 6`, then `2 - 8 = -6`; the second pair reverses that order and ends at `6`.
- **Flow branches merge:** the two independent Math branches enter Join through A and B. Join releases one combined Flow stream to Output.

The expected Math results are `6, -6, -6, 6`; the cycle pair evaluates to `1` and `3`. Output contains the four ordered Math operations from the two joined branches.
