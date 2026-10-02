/**
 * A small list of very common passwords (SPEC 5.16 "check against a small common-password
 * list"), compared case-insensitively. Most short entries are already refused by the
 * 10-character minimum; they stay so the list remains useful if the minimum changes. The long
 * entries are the ones that matter: keyboard walks, digit runs and words with "123" appended.
 */
const LIST = `
123456 password 12345678 qwerty 123456789 12345 1234 111111 1234567 dragon 123123 baseball
abc123 football monkey letmein 696969 shadow master 666666 qwertyuiop 123321 mustang
1234567890 michael 654321 superman 1qaz2wsx 7777777 121212 000000 qazwsx 123qwe killer
trustno1 jordan jennifer zxcvbnm asdfgh hunter buster soccer harley batman andrew tigger
sunshine iloveyou 2000 charlie robert thomas hockey ranger daniel starwars klaster 112233
george computer michelle jessica pepper 1111 zxcvbn 555555 11111111 131313 freedom 777777
pass maggie 159753 aaaaaa ginger princess joshua cheese amanda summer love ashley nicole
chelsea biteme matthew access yankees 987654321 dallas austin thunder taylor matrix
william corvette hello martin heather secret merlin diamond 1234qwer gfhjkm hammer silver
222222 88888888 anthony justin test bailey q1w2e3r4t5 patrick internet scooter orange
11111 golfer cookie richard samantha bigdog guitar jackson whatever mickey chicken
sparky snoopy maverick phoenix camaro peanut morgan welcome falcon cowboy ferrari samsung
andrea smokey steelers joseph mercedes dakota arsenal eagles melissa boomer booboo spider
nascar monster tigers yellow xxxxxx 123123123 gateway marina diablo bulldog qwer1234
compaq purple banana junior hannah 123654 porsche lakers iceman money cowboys
987654 london tennis 999999 ncc1701 coffee scooby 0000 miller boston q1w2e3r4 brandon
yamaha chester mother forever johnny edward 333333 oliver redsox player nikita knight
fender barney midnight please brandy chicago badboy slayer rangers charles angel flower
bigdaddy rabbit wizard jasper enter rachel chris steven winner adidas victoria
natasha 1q2w3e4r jasmine winter prince marine ghbdtn fishing cocacola casper
james 232323 raiders 888888 marlboro gandalf asdfasdf crystal 87654321 12344321 golden
8675309 rosebud captain paris xavier friends welcome1 password1 password12 password123
password1234 password12345 passw0rd p@ssword p@ssw0rd p@ssw0rd1 admin admin123 admin1234
administrator root toor changeme changeme123 default guest letmein1 letmein123 monkey123
dragon123 qwerty1 qwerty12 qwerty123 qwerty1234 qwerty12345 qwerty123456 qwertyuiop123
qwertyuiop1 qwertyqwerty qwerasdfzxcv 1q2w3e4r5t 1q2w3e4r5t6y 1q2w3e 1qaz2wsx3edc
1qazxsw2 1qazxsw23edc zaq12wsx zaq1zaq1 zaq12wsxcde3 qazwsxedc qazwsxedc123 qazwsxedcrfv
q1w2e3r4t5y6 q2w3e4r5t6 a1b2c3d4 a1b2c3d4e5 1a2b3c4d 1a2b3c4d5e abcd1234 abcd12345
abcd123456 abc12345 abc123456 abc1234567 abcdef abcdefg abcdefg123 abcdefgh abcdefghi
abcdefghij asdf1234 asdf123456 asdfghjk asdfghjkl asdfghjkl1 asdfasdfasdf zxcvbnm1
zxcvbnm123 zxcvbnmasdfghjkl qweasdzxc qweasd123 1234554321 1234512345 123451234512345
12341234 1234123412341234 0123456789 9876543210 0987654321 1111111111 2222222222
0000000000 1212121212 1231231231 123123123123 112233445566 11223344556677 1122334455
147258369 159357 1597534560 741852963 789456123 963852741 123456a 123456789a 123456789q
1234567890q 12345678910 123456789abc 1234567a 12345qwert 12345qwerty 123qweasd
123qweasdzxc 123abc 123456abc 654321abc iloveyou1 iloveyou2 iloveyou12 iloveyou123
iloveyouiloveyou loveyou loveyou1234 lovely loveme loveme123 sunshine1 sunshine123
princess1 princess123 football1 football12 football123 baseball1 baseball12 baseball123
basketball basketball1 soccer123 hockey123 superman1 superman123 batman123 batman12345
spiderman spiderman1 starwars1 starwars123 pokemon pokemon123 minecraft minecraft123
playstation playstation2 xbox360 nintendo charlie123 michael123 jennifer123 jordan23
jordan2323 liverpool liverpool1 chelsea123 arsenal123 manchester manutd juventus
barcelona realmadrid computer123 internet123 whatever1 whatever123 hellokitty hello123
hello12345 helloworld helloworld1 goodmorning goodnight welcome123 welcome1234
mypassword mypassword1 mypassword123 secretpassword secret123 passwordpassword
password!123 password1! passpass trustnoone trustno1234 masterpassword master123
letmein1234 unbelievable whatsup blink182 blink182182 pakistan123 bangladesh india123
sunflower sunflower1 butterfly butterfly1 chocolate chocolate1 december december12
september september1 november november11 october january february 1qaz@wsx monkey12345
shadow123 dragonball naruto naruto123 sasuke onepiece doraemon pikachu tinkerbell
cheesecake strawberry pineapple watermelon blueberry cupcake cookie123 ilovegod jesus
jesus123 jesuschrist blessed blessing godisgood faith123 angel123 angels heaven
freedom1 freedom123 liberty america usa123 canada london123 paris123 newyork
california florida texas chicago1 summer123 summer2024 summer2025 summer2026 winter123
winter2025 spring2026 autumn2026 password2024 password2025 password2026 welcome2026
qwerty2026 abcabc123 aaaaaaaaaa zzzzzzzzzz qqqqqqqqqq abcabcabcabc lolololol lollollol
hahahahaha hehehehe 696969696 11111111111 100200300 5201314 woaini1314 520520 123456aa
aa123456 aa12345678 qq123456 a123456 a12345678 a123456789 asd123 asd123456 zxc123
zxc123456 qwe123 qwe123456 147258 147852 258456 369369 123789 456789 789789 456123
159951 753951 852456 13579 2468 1357924680 135792468 24682468 cool1234 killer123 hunter2
hunter123 ranger123 tigger123 maggie123 buster123 ginger123 pepper123 cheese123 banana123
orange123 purple123 yellow123 silver123 golden123 diamond123 crystal123 matrix123
thunder123 phoenix123 falcon123 eagle123 tiger123 lion123 wolf123 bear123 fish123
blackcat whitecat superstar rockstar popstar allstar letmeinplease openup opensesame
nopassword notmypassword forgotpassword ihatepasswords passwordispassword abcdabcd
qwertyui 1q2w3e4r5 zaq123 asdzxc 789456 147369 963258 951753 121314 131415 141516
212223 202020 101010 112211 223344 334455 445566 556677 667788 778899 998877 102030
`;

export const COMMON_PASSWORDS: ReadonlySet<string> = new Set(
  LIST.split(/\s+/)
    .filter(Boolean)
    .map((p) => p.toLowerCase()),
);

/** True when the password is on the list, or is one character repeated. */
export function isCommonPassword(password: string): boolean {
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return true;
  return lower.length > 0 && [...lower].every((ch) => ch === lower[0]);
}
