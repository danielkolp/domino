import { topicPack } from './topic-pack';

export default topicPack('games', [
  ['Classic board games', 'classic board game', [
    [['Chess', 5], 'Checkmate', 'In chess, what is the position called when a king is under attack and has no legal escape?', 'Checkmate immediately ends the game.', 'In which game does checkmate end play?'],
    [['Go', 5, 'Weiqi|Baduk'], ['Liberty', 3, 'Liberties'], 'What do Go players call an empty intersection immediately adjacent to a stone or connected group?', 'A group of Go stones must have a liberty to remain on the board.'],
    [['Backgammon', 4], ['Bearing off', 3, 'Bear off'], 'What is removing your checkers from the board at the end of a backgammon game called?', 'Players bear off once all of their checkers are in their home board.'],
    [['Reversi', 4, 'Othello'], ['Disc', 4, 'Disk|Discs|Disks'], 'What is each two-sided black-and-white piece in Reversi called?', 'Players flip their opponent’s discs when they bracket them.'],
    [['Checkers', 5, 'Draughts'], ['King', 5], 'What does a checker become when it reaches the farthest row?', 'A promoted checker is a king.'],
    [['Mancala', 4, 'Mankala'], ['Sowing', 3], 'What term describes dropping pieces one at a time into successive pits in mancala games?', 'Mancala players sow counters along a row of pits.'],
    [['Mahjong', 5, 'Mah-jongg|Mah jong'], ['Chow', 3, 'Chi'], 'In common English mahjong terminology, what is a meld of three consecutive tiles in one suit called?', 'A chow is a suited sequence of three tiles.'],
    [['Scrabble', 5], ['Bingo', 4], 'In North American Scrabble, what is a play using all seven tiles from the rack called?', 'A bingo earns a 50-point bonus in standard Scrabble.'],
  ]],
  ['Chess pieces and rules', 'chess piece or special move', [
    [['Rook', 5, 'Castle'], 'Castling', 'What special move repositions both the rook and the king in a single turn?', 'Castling is the only standard chess move in which both pieces are moved.'],
    [['Pawn', 5], ['En passant', 4, 'En passant capture|E.p.'], 'What is the special pawn capture allowed immediately after an adjacent enemy pawn advances two squares?', 'En passant must be played on the turn immediately after the two-square advance.', 'Which chess piece makes an en passant capture?'],
    [['Knight', 5, 'Horse'], 'Chess', 'In which game does the knight move in an L shape?', 'A chess knight moves two squares along one axis and one along the other.'],
    [['Bishop', 5], 'Chess', 'In which board game is a bishop always confined to one color of square?', 'A chess bishop moves only along diagonals.'],
    [['Queen', 5], 'Pawn', 'When a chess piece reaches the far rank and is promoted to a queen, what was it originally?', 'Only a pawn can be promoted in standard chess.'],
    [['King', 5], ['Stalemate', 4], 'What is the drawn position in which the player to move has no legal move but their king is not in check?', 'A stalemate draws the game.'],
    [['Castling', 4], 'King', 'Which chess piece moves two squares in standard castling?', 'The king moves two squares and the rook is placed on the crossed square.'],
    ['En passant', 'Chess', 'In which board game can a pawn capture en passant?', 'En passant is a special pawn capture in chess.'],
    [['Pawn promotion', 4, 'Promotion|Promoting a pawn|Underpromotion'], 'Pawn', 'Which chess piece must be promoted when it reaches the farthest rank?', 'A pawn that reaches the farthest rank becomes a queen, rook, bishop or knight.'],
  ]],
  ['Card games', 'card game', [
    [['Bridge', 5, 'Contract bridge'], ['Dummy', 3], 'In contract bridge, what is the declarer’s partner called once their cards are laid face up?', 'The dummy’s cards are visible and played under the declarer’s direction.'],
    [['Poker', 5], ['Royal flush', 5], 'What is an ace-high straight flush called in poker?', 'A royal flush runs from ten to ace in one suit.'],
    [['Blackjack', 5, 'Twenty-one|21'], ['Ace', 5], 'Which card rank can count as either one or eleven in blackjack?', 'An ace counts as eleven unless that would make the hand go over 21.', 'In which casino game can an ace count as either one or eleven?'],
    [['Hearts', 4], ['Queen of spades', 4], 'Which single card is normally worth 13 penalty points in Hearts?', 'The queen of spades counts for 13 points in standard Hearts.'],
    [['Cribbage', 4, 'Crib'], ['Cribbage board', 3, 'Pegboard'], 'What peg-and-hole device is traditionally used to keep score in cribbage?', 'Players move pegs along the holes in a cribbage board.'],
    [['Canasta', 4], ['Meld', 4], 'What is a set of same-rank cards laid down together in Canasta called?', 'A meld in Canasta consists of at least three cards of the same rank, with rules for wild cards.'],
    [['Euchre', 4], ['Right bower', 3], 'In euchre, what is the highest trump card, the jack of the trump suit, called?', 'The jack of the trump suit is the right bower.'],
  ]],
  ['Video games', 'video game', [
    [['Super Mario Bros.', 5, 'Super Mario Brothers|SMB'], ['Bowser', 5, 'King Koopa'], 'Who is the main villain Mario faces in Super Mario Bros. on the NES?', 'Bowser is the antagonist in the original Super Mario Bros.'],
    [['The Legend of Zelda', 5, 'Zelda|Legend of Zelda'], ['Triforce', 5], 'What golden relic made from three triangles recurs throughout The Legend of Zelda series?', 'The Triforce is associated with power, wisdom and courage.', 'Which game series features a relic called the Triforce?'],
    [['Tetris', 5], ['Tetromino', 4, 'Tetrominoes|Tetrimino'], 'What is each four-square piece in Tetris called?', 'A tetromino joins four equal squares edge to edge.', 'In what classic puzzle game do tetrominoes fall into a well?'],
    [['Pac-Man', 5, 'Pacman'], ['Power pellet', 4, 'Energizer'], 'What item temporarily lets Pac-Man eat the ghosts?', 'A power pellet briefly changes how Pac-Man interacts with the ghosts.'],
    [['Minecraft', 5], ['Creeper', 5], 'Which green hostile creature in Minecraft approaches silently and explodes near the player?', 'Creepers are known for their quiet approach and explosion.'],
    [['Portal', 5], ['GLaDOS', 4, 'Genetic Lifeform and Disk Operating System'], 'Which artificial intelligence directs the tests in the original Portal?', 'GLaDOS runs the Aperture Science test chambers.'],
    [['Street Fighter II', 5, 'Street Fighter 2'], ['Hadouken', 4, 'Hadoken'], 'What is the name of Ryu’s signature projectile in Street Fighter II?', 'The Hadouken is a projectile attack used by Ryu and Ken.'],
    [['Space Invaders', 5], ['Taito', 4], 'Which Japanese company originally released the Space Invaders arcade game?', 'Taito released Space Invaders in Japan in 1978.'],
  ]],
]);
