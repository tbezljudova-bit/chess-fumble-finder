import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

export function MethodDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-10 px-3 text-ink-soft">
          How a turning point is chosen
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">The rule</DialogTitle>
          <DialogDescription>
            One move, not a list of inaccuracies. The rule is fixed so two people looking at the same game get the same answer.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm leading-6 text-ink-soft">
          <p>
            Stockfish scores every position. Those scores are turned into a win probability with the public Lichess
            curve, always from the side being reviewed. A pawn near equality is about 8 points.
          </p>
          <p>
            A move can be the turning point only if it was yours, the game was still competitive (at least a 30%
            chance before the move), and your win probability fell by at least 8 points. It also has to stay down.
            If a later position climbs back, that move is marked as recovered, not as the hinge.
          </p>
          <p>
            The score for a move is the smaller of two numbers: how much that move itself dropped, and how far the
            rest of the game stayed below the chance you had before it. A later collapse does not get added onto an
            earlier move. Among the moves that qualify, the largest of those scores wins. Ties go to the earlier move.
          </p>
          <p>
            Mistake types are rules of thumb on the move you played and the move the engine preferred. A piece left
            where the reply wins it is a hanging piece. A fork the engine wanted is a missed tactic. A plain winning
            capture is a missed capture. King safety and pawn weaknesses have their own checks. Anything else is a
            positional slip. If the clock at the start of the move was 20 seconds or less, the label becomes time
            trouble and the other label is kept underneath. The clock has to be in the PGN.
          </p>
          <p>
            Across games, the headline is the largest group that shares a phase, a mistake type, and whether the
            turning move was tied up with a capture. A group of one is not a pattern. The count is out of every game
            in the set, including games that had no turning point.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
