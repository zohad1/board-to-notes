# 3. Rules instead of a trained model

## The question

Finding a person in a picture is a usual task for a trained model. Is one needed here?

## Compared

| Way | For | Against |
| --- | --- | --- |
| A model that finds people | Knows people in each place and each light | Must be loaded first and needs a strong phone. An arm, a sleeve or a book in front of the board is easily missed |
| Compare each square with the empty board | Finds whatever is in front, also a chair or a hand. Fast | Has to learn the empty board first, and strong changes of light confuse it for a while |

## Decided

Compare with the board. The camera stands still and the board is one colour, so the question is only "is this square the board?", and not "what is this?".

A pixel counts as ink only if it stayed the same in most of the pictures in which its square was free. Somebody who walks past does not stay the same.
