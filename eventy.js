LR.eventsText = String.raw`
# ======================================================================
#  ZDARZENIA - LENIWA RZEKA
# ======================================================================
#  Gra czyta ten plik bezpośrednio. Zmień tekst, zapisz (Ctrl+S), odśwież
#  grę (F5) i gotowe. Jeśli coś będzie nie tak, gra napisze to w lobby.
#
#  REGUŁA RZEKI
#  Tajemnica, jedna na grę. Rozstrzyga, kto na końcu wyjdzie:
#     NORMALNA      każdy ma własny los: im więcej kaczek, tym większa szansa.
#                   Nie ma swoich haseł, wskazówki mówią wtedy tylko o testach.
#     RAZEM         jeden wspólny los dla wszystkich
#     JEDEN         wychodzi tylko osoba, która ma najwięcej kaczek

#     PIEKŁO        wszyscy trafiają do piekła oprócz osób ze zjeżdżalni
#
#  RODZAJE ZDARZEŃ (w grze jest od 11 do 14 rund, losowo)
#  decyzja     kradzież, nurkowanie, zjeżdżalnia (kto w nią wpadnie, znika
#              do finału; sama w sobie nie jest regułą rzeki)
#  wyścig      jedna opcja z efektem "pierwszy +1"        (1 na grę)
#              Zawsze przed pierwszym testem, żeby było co stracić.
#              Gra losuje, ile jest kaczek (1-4, zawsze mniej niż graczy),
#              i dostaje je tyle osób, które klikną najszybciej. Liczbę
#              dopisuje sama, więc w tekstach jej nie podawaj.
#  wskazówka   WSKAZÓWKA: tak, bez opcji. Jedna osoba      (4-7 na grę)
#              widzi na telefonie hasło. Każdy test ma swoją wskazówkę
#              gdzieś PRZED sobą, a pozostałe mówią o regule rzeki.
#              Przy regule PIEKŁO wszystkie są przed zjeżdżalnią.
#  test        ma linie REGUŁA. Grupa musi coś zrobić       (3-5 na grę)
#              i tylko jedna opcja jest bezpieczna. Zła gniewa rzekę:
#              fala zabiera KAŻDEMU 1 kaczkę.
#
#  ZASADY
#  - Nie ruszaj pierwszej i ostatniej linii pliku.
#  - Nie używaj znaku odwrotnego apostrofu (ten pod Esc).
#  - Linie zaczynające się od # to notatki, gra je pomija.
#    Możesz tak dopisywać mi uwagi, np.  # nudne, wymyśl coś innego
#  - Nowe zdarzenie: skopiuj całe istniejące i zmień nazwę po ===.
#    Usunięcie zdarzenia: skasuj wszystko od === do następnego ===.
#  - Wystarczy, że poprawisz wersję PL. Angielską dopasuję potem.
#
#  POLA
#  CZAS       ile sekund na decyzję

#  ZAWSZE     tak = losowane w pierwszej kolejności
#  WYBÓR      osoba = telefon od razu pokazuje listę graczy
#  ANIMACJA   która scena ma się pojawić (bez tego: o nazwie zdarzenia):
#             lights shape duckling bubbles tiles vent chair
#             float slide showers sign
#             noodle lilo ball bigduck clown
#             Animacja skutku zależy od KOLEJNOŚCI opcji, więc jeśli je
#             zamienisz miejscami albo zmienisz ich sens, daj znać.
#  KONIEC     tylko we wskazówce: którą animację skutku pokazać (1, 2)
#  REGUŁA     tylko w teście:  REGUŁA A PL: hasło
#             Znaczy: bezpieczna może być opcja A, a to hasło na nią naprowadza.
#             Można dać kilka haseł do jednej opcji. Jeśli są reguły dla A i dla B,
#             gra losuje jedną z nich, a trafny wybór daje głosującym +1.
#             Jeśli reguła jest tylko jedna, obowiązuje zawsze i nie ma nagrody.
#  OPIS       widać na telewizorze razem z opcjami
#  NARRATOR   czyta to na głos, gdy zdarzenie się pojawia
#  * OPCJA    przycisk na telefonie (od 2 do 4 opcji; w wyścigu jedna)
#  EFEKT      (nieobowiązkowy) co daje ta opcja:
#             kradnij 1     wybierasz na telefonie, komu zabrać kaczkę
#             pilnuj        kto spróbuje cię okraść, sam oddaje ci kaczkę
#             wrzuć         głos na osobę, która trafi do zjeżdżalni i znika
#                           z gry aż do finału
#             pierwszy +1   WYŚCIG: po kaczce dla najszybszych
#             wskazówka 50% kto to wybierze, czyta hasło, ale ma 50% szans
#                           na stratę kaczki
#             fala          jeśli grupa to wybierze, przychodzi fala
#             Działają też dawne: wszyscy +1, ja +1, sam +1, tłum -1,
#             najbogatszy -1, ryzyko 55% +1/-1
#  SKUTEK     narrator czyta to, gdy ta opcja wygra głosowanie
#             NARRATOR i SKUTEK mogą być podane kilka razy, każdy w nowej
#             linii. Gra losuje jeden i nie powtarza go, dopóki nie zużyje
#             pozostałych. Możesz dopisywać, ile chcesz.
#
#  Każdy zaczyna bez kaczek. Kto nie zagłosuje, traci 1 kaczkę.
# ======================================================================

=== lights
CZAS: 15
TYTUŁ PL: ŚWIATŁA GASNĄ
TYTUŁ EN: THE LIGHTS GO OUT
OPIS PL: Przez chwilę nikt nikogo nie widzi.
OPIS EN: For a while, no one can see anyone.
NARRATOR PL: Lampy odpoczywają. To, co zrobicie po ciemku, zostanie między wami a wodą.
NARRATOR EN: The lamps are resting. What you do in the dark is between you and the water.
NARRATOR PL: Ciemność też ma swoje godziny otwarcia. Właśnie się zaczęły.
NARRATOR EN: The dark keeps opening hours as well. They have just begun.
NARRATOR PL: Nie zapalajcie niczego. Ktoś dopiero co przyzwyczaił do tego oczy.
NARRATOR EN: Do not strike a light. Someone's eyes have only just grown used to this.

* OPCJA PL: Pilnuj swoich kaczek
  OPCJA EN: Guard your ducks
  EFEKT: pilnuj
  SKUTEK PL: Światło wróciło. Wszystko jest na swoim miejscu. Tylko kaczki patrzą w drugą stronę.
  SKUTEK EN: The light returned. Everything is where it was. Only the ducks are facing the other way.
  SKUTEK PL: Kiedy znów zrobiło się jasno, kaczki były odwrócone. Coś im pokazywano.
  SKUTEK EN: When it grew light again, the ducks were turned away. Something had been shown to them.
  SKUTEK PL: Trzymaliście je mocno. Mimo to każda zdążyła się odwrócić.
  SKUTEK EN: You held them tightly. Even so, every one of them found time to turn around.
* OPCJA PL: Spróbuj ukraść
  OPCJA EN: Try to steal
  EFEKT: kradnij 1
  SKUTEK PL: Słychać było plusk, potem kilka następnych. Policzcie, co wam zostało.
  SKUTEK EN: There was a splash, and then several more. Count what you have left.
  SKUTEK PL: W ciemności dłonie są do siebie podobne. Jednej z nich nikt się nie przyznał.
  SKUTEK EN: In the dark, all hands are much alike. No one would own to one of them.
  SKUTEK PL: Światło wróciło za wcześnie. Kilkoro z was miało jeszcze wyciągnięte ręce.
  SKUTEK EN: The light came back too soon. Several of you still had your arms outstretched.


=== shape
CZAS: 15
TYTUŁ PL: KSZTAŁT POD NOGAMI
TYTUŁ EN: A SHAPE BELOW
OPIS PL: Pod kołami przesuwa się długi cień. Tam, gdzie był, na dnie widać litery.
OPIS EN: A long shadow is passing beneath the floats. Where it has been, there are letters on the bottom.
NARRATOR PL: To może być cień. Trzeba by tylko ustalić, czyj.
NARRATOR EN: It may be a shadow. One would only need to establish whose.
NARRATOR PL: Płynie dokładnie pod nami i dokładnie tak szybko jak my.
NARRATOR EN: It swims exactly beneath us, and exactly as fast as we do.
NARRATOR PL: Lampy są nad nami, więc cień powinien być nasz. Policzcie głowy.
NARRATOR EN: The lamps are above us, so the shadow ought to be ours. Count the heads.

* OPCJA PL: Zanurkuj i przeczytaj
  OPCJA EN: Dive and read
  EFEKT: wskazówka 50%
  SKUTEK PL: Na dole były tylko płytki. Cień leżał na nich jeszcze przez chwilę, już bez nikogo.
  SKUTEK EN: There was only tile down there. The shadow lay on it a moment longer, belonging to no one.
  SKUTEK PL: Litery starły się pod palcami. Były świeże.
  SKUTEK EN: The letters came away beneath the fingers. They were fresh.
  SKUTEK PL: Z dna widać było koła od spodu. O jedno za dużo.
  SKUTEK EN: From the bottom one could see the floats from beneath. There was one too many.
* OPCJA PL: Zostań na powierzchni
  OPCJA EN: Stay on the surface
  SKUTEK PL: Popłynęło przodem. Zna drogę.
  SKUTEK EN: It went on ahead. It knows the way.
  SKUTEK PL: Zaczekało chwilę, czy ktoś się nie rozmyśli. Potem odpłynęło.
  SKUTEK EN: It waited a moment, in case someone changed their mind. Then it swam on.
  SKUTEK PL: Cień odpłynął. Woda w tym miejscu jeszcze długo była ciemna.
  SKUTEK EN: The shadow has gone. The water there stayed dark for a long time.


=== duckling
CZAS: 10
ZAWSZE: tak
TYTUŁ PL: KACZUSZKI!
TYTUŁ EN: DUCKS!
OPIS PL: Dla wszystkich nie starczy.
OPIS EN: There are not enough for everyone.
NARRATOR PL: O. Kaczuszki. Proszę policzyć ręce, a potem kaczuszki.
NARRATOR EN: Oh. Ducks. Kindly count the hands, and then the ducks.
NARRATOR PL: Są małe, żółte i nie należą do nikogo. To się za chwilę zmieni.
NARRATOR EN: They are small, and yellow, and belong to no one. That is about to change.
NARRATOR PL: Przypłynęły same. Rzadko się zdarza, żeby coś tu przypłynęło samo.
NARRATOR EN: They came of their own accord. It is rare for anything here to do that.

* OPCJA PL: Łap!
  OPCJA EN: Grab!
  EFEKT: pierwszy +1
  SKUTEK PL: Szybsze dłonie mają, co chciały. Pozostałe wróciły pod wodę.
  SKUTEK EN: The quicker hands have what they wanted. The others went back beneath the water.
  SKUTEK PL: Zabrane. Te, które zostały, zapamiętały twarze.
  SKUTEK EN: Taken. Those left behind have remembered the faces.
  SKUTEK PL: Było ich mniej niż dłoni. Rzeka wiedziała o tym od początku.
  SKUTEK EN: They were fewer than the hands. The river had known that from the start.


=== bubbles
CZAS: 16
TYTUŁ PL: BĄBELKI
TYTUŁ EN: BUBBLES
OPIS PL: Woda robi się ciepła i zaczyna bulgotać. Zgódźcie się, co robicie.
OPIS EN: The water grows warm and begins to bubble. Agree on what you will do.
REGUŁA A PL: Kiedy woda się gotuje, trzeba zamieszać.
REGUŁA A PL: Piana lubi, gdy ktoś ją rozgania.
REGUŁA A EN: When the water boils, one ought to stir.
REGUŁA A EN: The foam likes to be chased.
REGUŁA B PL: To, co oddycha pod pianą, widzi tylko ruch.
REGUŁA B PL: Kiedy woda się gotuje, ani drgnij.
REGUŁA B EN: What breathes beneath the foam can see only movement.
REGUŁA B EN: When the water boils, do not stir.
NARRATOR PL: Odprężcie się. Nie ma tu żadnych dysz, ale to przecież nie szkodzi.
NARRATOR EN: Be at ease. There are no jets here, but surely that does no harm.
NARRATOR PL: To nie jest wrzątek. Wrzątek nie robi przerw na oddech.
NARRATOR EN: This is not boiling. Boiling water does not pause for breath.
NARRATOR PL: Atrakcja relaksacyjna. Wyłączono ją z użytku razem z tymi, którzy z niej korzystali.
NARRATOR EN: A relaxation feature. It was taken out of service, together with those who were using it.

* OPCJA PL: Rozgońcie pianę rękami
  OPCJA EN: Sweep the foam away
  SKUTEK PL: Bąbelki ustały wszystkie naraz. Kilka dłoni nie zdążyło się cofnąć.
  SKUTEK EN: The bubbles stopped, all of them at once. Several hands had not yet withdrawn.
  SKUTEK PL: Pod pianą nie było nic. Dopiero to was zaniepokoiło.
  SKUTEK EN: There was nothing beneath the foam. Only then did you grow uneasy.
  SKUTEK PL: Piana rozstąpiła się posłusznie. Zbyt posłusznie.
  SKUTEK EN: The foam parted obediently. A little too obediently.
* OPCJA PL: Siedźcie bez ruchu
  OPCJA EN: Sit perfectly still
  SKUTEK PL: Bąbelki ustały wszystkie naraz. W ciszy słychać było, jak ktoś wypuszcza powietrze.
  SKUTEK EN: The bubbles stopped, all of them at once. In the quiet, someone finished breathing out.
  SKUTEK PL: Ostatni bąbel długo nie chciał pęknąć. Patrzył.
  SKUTEK EN: The last bubble was slow to burst. It was watching.
  SKUTEK PL: Nikt się nie poruszył. Coś pod wami także przestało.
  SKUTEK EN: No one moved. Something beneath you stopped moving too.


=== tiles
CZAS: 14
WSKAZÓWKA: tak
KONIEC: 1
TYTUŁ PL: ZDARTE PŁYTKI
TYTUŁ EN: TORN TILES
OPIS PL: Ktoś zdarł kilka płytek. W tynku są ślady drapania, a jedna osoba widzi w nich litery.
OPIS EN: Someone has torn off a few tiles. There are scratches in the plaster, and one person can see letters in them.
NARRATOR PL: Zdejmowano je starannie, gołymi rękami. Trwało to lata.
NARRATOR EN: They were removed with care, and with bare hands. It took years.
NARRATOR PL: Pod płytkami jest tynk, pod tynkiem cegła, a pod cegłą ktoś, kto się nie poddał.
NARRATOR EN: Beneath the tiles is plaster, beneath the plaster brick, and beneath the brick someone who did not give up.
NARRATOR PL: Remont rozpoczęto od środka ściany.
NARRATOR EN: The repairs were begun from inside the wall.
SKUTEK PL: Odpadła jeszcze jedna. Pod nią też ktoś drapał, tylko że od drugiej strony.
SKUTEK EN: One more has fallen. Someone had scratched beneath it too, only from the other side.
SKUTEK PL: Płytka odpadła sama. Drapanie ustało, jakby ktoś nasłuchiwał.
SKUTEK EN: The tile came off by itself. The scratching stopped, as if someone were listening.
SKUTEK PL: Jeszcze jedna płytka mniej. Zostało ich naprawdę niewiele.
SKUTEK EN: One tile fewer. There are really not many left.


=== vent
CZAS: 14
WSKAZÓWKA: tak
KONIEC: 1
TYTUŁ PL: WENTYLACJA
TYTUŁ EN: THE VENT
OPIS PL: Z kratki wentylacyjnej dobiega gwar pełnego basenu. Jedna osoba rozróżnia słowa.
OPIS EN: From the vent comes the sound of a crowded pool. One person can make out the words.
NARRATOR PL: Lato, sądząc po głosach. Którego roku, tego z głosów nie słychać.
NARRATOR EN: Summer, by the sound of it. Which year, one cannot tell by the sound.
NARRATOR PL: Kanał wentylacyjny kończy się po dwóch metrach. Głosy są znacznie dalej.
NARRATOR EN: The duct ends after two metres. The voices are a good deal further off.
NARRATOR PL: Słychać plusk, śmiech i gwizdek. Słychać też, że ktoś powtarza wasze słowa.
NARRATOR EN: One can hear splashing, laughter, a whistle. One can also hear someone repeating your words.
SKUTEK PL: Wszyscy umilkli jednocześnie, a wstążki opadły. Teraz to oni słuchają.
SKUTEK EN: They all fell silent together, and the ribbons dropped. Now they are the ones listening.
SKUTEK PL: Wentylator stanął. Ktoś po drugiej stronie powiedział: ciszej.
SKUTEK EN: The fan has stopped. Someone on the other side said: hush.
SKUTEK PL: Wstążki opadły. Tamten basen właśnie zamknięto.
SKUTEK EN: The ribbons have dropped. That other pool has just closed.


=== chair
CZAS: 16
TYTUŁ PL: KRZESŁO RATOWNIKA
TYTUŁ EN: THE LIFEGUARD'S CHAIR
OPIS PL: Puste. Gwizdek na sznurku jeszcze się kołysze.
OPIS EN: Empty. The whistle on its cord is still swinging.
REGUŁA A PL: Ratownik zasnął. Ktoś powinien go obudzić.
REGUŁA A PL: Gwizdek czeka. Cisza przy krześle go obraża.
REGUŁA A EN: The lifeguard has fallen asleep. Someone ought to wake him.
REGUŁA A EN: The whistle is waiting. Silence beside the chair offends it.
REGUŁA B PL: Kto gwiżdże na cudzym dyżurze, ten go przejmuje.
REGUŁA B PL: Przy krześle mówi się szeptem. Albo wcale.
REGUŁA B EN: Whoever whistles on another's shift takes it over.
REGUŁA B EN: Beside the chair one whispers. Or says nothing.
NARRATOR PL: Dyżur trwa. Tylko dyżurnego chwilowo nie widać.
NARRATOR EN: The shift goes on. It is only that the one on duty cannot be seen just now.
NARRATOR PL: Regulamin nakazuje obecność ratownika. Regulamin nie mówi, że żywego.
NARRATOR EN: The rules require a lifeguard to be present. The rules do not say alive.
NARRATOR PL: Widać stąd cały basen. Tego, kto siedział, stąd nie widać.
NARRATOR EN: From there one can see the whole pool. From here one cannot see who was sitting there.

* OPCJA PL: Zagwiżdżcie
  OPCJA EN: Blow the whistle
  SKUTEK PL: Echo wróciło po dłuższej chwili. Gwizdnęło dwa razy.
  SKUTEK EN: The echo took its time returning. It whistled twice.
  SKUTEK PL: Na gwizdek nikt nie przyszedł. Coś jednak wyszło z wody, posłusznie.
  SKUTEK EN: No one came at the whistle. But something did leave the water, obediently.
  SKUTEK PL: Gwizdek był mokry od środka. Ktoś używał go niedawno.
  SKUTEK EN: The whistle was wet on the inside. Someone had used it lately.
* OPCJA PL: Przepłyńcie cicho
  OPCJA EN: Drift past quietly
  SKUTEK PL: Krzesło powoli obracało się za nami, aż zniknęło za zakrętem.
  SKUTEK EN: The chair turned slowly to follow us, until the bend hid it.
  SKUTEK PL: Minęliśmy je bez słowa. Krzesło odprowadziło nas wzrokiem.
  SKUTEK EN: We passed it without a word. The chair followed us with its gaze.
  SKUTEK PL: Nikt nas nie upomniał. Krzesło tylko obróciło się, żeby lepiej widzieć.
  SKUTEK EN: No one reprimanded us. The chair merely turned, to see better.


=== sign
CZAS: 14
WSKAZÓWKA: tak
KONIEC: 1
TYTUŁ PL: NIE BIEGAĆ
TYTUŁ EN: NO RUNNING
OPIS PL: Tabliczka informacyjna. Pod zakazem jest jeszcze jedno zdanie, które widzi jedna osoba.
OPIS EN: An information sign. Beneath the prohibition there is one more sentence, and one person can see it.
NARRATOR PL: Regulamin obiektu. Napisano go po tym, jak ktoś jednak pobiegł.
NARRATOR EN: The rules of the facility. They were written after someone ran all the same.
NARRATOR PL: Farba jest stara, ale ktoś ją co roku poprawia.
NARRATOR EN: The paint is old, but someone touches it up every year.
NARRATOR PL: Zakaz dotyczy biegania. O uciekaniu nie ma mowy.
NARRATOR EN: The prohibition concerns running. It does not speak of running away.
SKUTEK PL: Postać na tabliczce przestała biec. Stoi i patrzy na was.
SKUTEK EN: The figure on the sign has stopped running. It stands, and it is looking at you.
SKUTEK PL: Zakaz właśnie przestał obowiązywać. Postać przestała uciekać.
SKUTEK EN: The prohibition has just ceased to apply. The figure has ceased to flee.
SKUTEK PL: Postać stanęła. Zrozumiała, że to nie miało sensu.
SKUTEK EN: The figure has stopped. It understood that there was no point.


=== showers
CZAS: 16
TYTUŁ PL: PRYSZNICE
TYTUŁ EN: THE SHOWERS
OPIS PL: Cztery prysznice leją wodę na nikogo. Zgódźcie się, co robicie.
OPIS EN: Four showers are running for nobody. Agree on what to do.
REGUŁA A PL: Przed wejściem do wody należy się opłukać. Tego nadal pilnują.
REGUŁA A PL: Kto wchodzi brudny, tego rzeka myje sama.
REGUŁA A EN: You are to rinse before entering the water. This is still enforced.
REGUŁA A EN: Whoever comes in unwashed is washed by the river itself.
REGUŁA B PL: Woda nie lubi, gdy leje się ją na próżno. Zakręćcie.
REGUŁA B PL: Pod prysznicem ktoś już stoi. Nie wchodźcie.
REGUŁA B EN: The water dislikes being spilled for nothing. Turn it off.
REGUŁA B EN: Someone is already standing in the shower. Do not go in.
NARRATOR PL: Prysznic przed kąpielą jest obowiązkowy. Kąpiel trwa już od dawna.
NARRATOR EN: One must shower before bathing. The bathing began long ago.
NARRATOR PL: Cztery stanowiska, wszystkie zajęte. Tak przynajmniej uważa woda.
NARRATOR EN: Four places, all of them occupied. So the water believes, at least.
NARRATOR PL: Leją się od otwarcia obiektu. Rachunek wciąż ktoś płaci.
NARRATOR EN: They have been running since the place opened. Someone is still paying the bill.

* OPCJA PL: Wejdźcie pod wodę
  OPCJA EN: Step under the water
  SKUTEK PL: Woda była ciepła. Jeden strumień omijał kogoś, kogo nie widać.
  SKUTEK EN: The water was warm. One of the streams was parting around someone who cannot be seen.
  SKUTEK PL: Opłukaliście się wszyscy. Ktoś obok jeszcze nie skończył.
  SKUTEK EN: You have all rinsed yourselves. Someone beside you has not finished yet.
  SKUTEK PL: Jeden strumień spływał po ramionach, których tam nie było.
  SKUTEK EN: One stream was running down shoulders that were not there.

* OPCJA PL: Zakręćcie wodę
  OPCJA EN: Turn the water off
  SKUTEK PL: Trzy ucichły. Czwarty nigdy nie miał kurka.
  SKUTEK EN: Three fell silent. The fourth never had a tap.
  SKUTEK PL: Trzy zakręcono. Przy czwartym ktoś najwyraźniej jeszcze stoi.
  SKUTEK EN: Three were turned off. At the fourth, someone is evidently still standing.
  SKUTEK PL: Zrobiło się ciszej. Czwarty leci dalej, tak jak przed budową.
  SKUTEK EN: It has grown quieter. The fourth runs on, as it did before the place was built.


=== float
CZAS: 14
WSKAZÓWKA: tak
KONIEC: 2
TYTUŁ PL: PUSTE KOŁO
TYTUŁ EN: AN EMPTY FLOAT
OPIS PL: Na dmuchańcu coś napisano. Pod tym kątem może to odczytać tylko jedna osoba.
OPIS EN: Something is written on the float. From this angle, only one person can read it.
NARRATOR PL: Czyjeś miejsce. Podpisane, jak widać.
NARRATOR EN: Someone's place. Signed, as you can see.
NARRATOR PL: Jest suche. Ktokolwiek w nim był, nie wyszedł do wody.
NARRATOR EN: It is dry. Whoever was in it did not leave by way of the water.
NARRATOR PL: Płynie w naszą stronę, choć nurt płynie w drugą.
NARRATOR EN: It is coming towards us, though the current is not.
SKUTEK PL: Podpłynęło bliżej i zrównało się z nami. Teraz jest nas właściwa liczba.
SKUTEK EN: It drew closer and fell in beside us. Now there is the right number of us.
SKUTEK PL: Ustawiło się w szeregu, jak ktoś, kto na chwilę odszedł i wrócił.
SKUTEK EN: It took its place in the row, like someone who had stepped away and returned.
SKUTEK PL: Płynie teraz z nami. Nie zagadujcie go.
SKUTEK EN: It is drifting with us now. Do not speak to it.


=== slide
CZAS: 18
WYBÓR: osoba
TYTUŁ PL: ZJEŻDŻALNIA
TYTUŁ EN: THE WATER SLIDE
OPIS PL: Żółta rura w ścianie. Kto w nią wpadnie, nie wróci na rzekę. Kogo wrzucić?
OPIS EN: A yellow pipe in the wall. Whoever goes in will not return to the river. Who shall it be?
NARRATOR PL: Zjeżdżalnia dla dzieci, od czterech lat. Górnej granicy wieku nie podano. Dolnego końca też nie.
NARRATOR EN: A slide for children aged four and over. No upper age is given. Nor any lower end.
NARRATOR PL: Woda spływa nią w dół, ale u dołu nikt nie widział wody.
NARRATOR EN: Water runs down it, but no one has ever seen water at the bottom.
NARRATOR PL: Zjeżdża się pojedynczo. To jedyny punkt regulaminu, którego nikt nie złamał.
NARRATOR EN: One goes down one at a time. It is the only rule that no one here has broken.

* OPCJA PL: Wrzuć wybraną osobę
  OPCJA EN: Throw someone in
  EFEKT: wrzuć
  SKUTEK PL: Śmiech słychać było jeszcze przez chwilę. Potem zaczął dobiegać z drugiej strony.
  SKUTEK EN: The laughter could be heard a while longer. Then it began to come from the other direction.
  SKUTEK PL: Zrobiło się was mniej. Woda od razu się wyrównała.
  SKUTEK EN: There are fewer of you now. The water levelled out at once.
  SKUTEK PL: Poszło szybko. Krzyk zatrzymał się w pierwszym zakręcie i już tam został.
  SKUTEK EN: It was quickly done. The scream caught in the first bend, and has stayed there.
* OPCJA PL: Nie wrzucaj nikogo
  OPCJA EN: Throw no one in
  SKUTEK PL: Nikt nie zjechał. Rura mimo to westchnęła, jak po kimś ciężkim.
  SKUTEK EN: No one went down. The pipe sighed all the same, as if after someone heavy.
  SKUTEK PL: Rura została pusta. Będzie o tym pamiętać.
  SKUTEK EN: The pipe was left empty. It will remember that.
  SKUTEK PL: Nikogo nie wskazaliście. Zjeżdżalnia ma czas.
  SKUTEK EN: You named no one. The slide has time.




=== noodle
CZAS: 14
WSKAZÓWKA: tak
KONIEC: 1
TYTUŁ PL: MAKARON
TYTUŁ EN: A FOAM NOODLE
OPIS PL: Piankowy makaron do pływania. Układa się w litery, ale tylko z jednego miejsca.
OPIS EN: A foam noodle. It curls into letters, but only when seen from one place.
NARRATOR PL: Pomaga utrzymać się na wodzie. O tym, kto go trzymał, nic mi nie wiadomo.
NARRATOR EN: It helps one stay afloat. Of whoever held it, I know nothing.
NARRATOR PL: Pianka, metr sześćdziesiąt. Wzrost się zgadza, reszta nie.
NARRATOR EN: Foam, one metre sixty. The height is right. The rest is not.
NARRATOR PL: Zgina się tam, gdzie zginają się ręce.
NARRATOR EN: It bends in the places where an arm would bend.
SKUTEK PL: Wyprostował się. Teraz wskazuje na was.
SKUTEK EN: It has straightened itself. Now it is pointing at you.
SKUTEK PL: Zesztywniał w jednej chwili. Pokazuje kogoś z was, ale nie powie kogo.
SKUTEK EN: It went stiff all at once. It is indicating one of you, but will not say whom.
SKUTEK PL: Wyprostował się na baczność. Ktoś nadpływa.
SKUTEK EN: It has straightened to attention. Someone is coming.


=== lilo
CZAS: 14
WSKAZÓWKA: tak
KONIEC: 1
TYTUŁ PL: DMUCHANIEC
TYTUŁ EN: AN AIR MATTRESS
OPIS PL: Pusty materac. Na poduszce ktoś coś napisał i widzi to jedna osoba.
OPIS EN: An empty mattress. Something is written on the pillow, and one person can see it.
NARRATOR PL: Jeszcze ciepły. Proszę nie pytać, od której strony.
NARRATOR EN: Still warm. Kindly do not ask on which side.
NARRATOR PL: Materac jednoosobowy. Ślady wskazują na dwie.
NARRATOR EN: A mattress for one. The marks suggest two.
NARRATOR PL: Ktoś na nim zasnął i odpłynął. Materac wrócił.
NARRATOR EN: Someone fell asleep on it and drifted away. The mattress came back.
SKUTEK PL: Ugiął się pośrodku. Komuś zrobiło się wygodnie.
SKUTEK EN: It has sunk in the middle. Someone has made themselves comfortable.
SKUTEK PL: Zagłębienie ma kształt pleców. Powoli przewraca się na bok.
SKUTEK EN: The hollow has the shape of a back. It is slowly rolling onto its side.
SKUTEK PL: Zapadł się bez skrzypnięcia. Teraz już nie jest pusty.
SKUTEK EN: It sank without a creak. It is not empty now.


=== ball
CZAS: 14
WSKAZÓWKA: tak
KONIEC: 1
TYTUŁ PL: PIŁKA
TYTUŁ EN: A BALL
OPIS PL: Obraca się powoli. Napis widać tylko przez chwilę i tylko z jednego koła.
OPIS EN: It turns slowly. The writing shows only for a moment, and only to one float.
NARRATOR PL: Ktoś ją rzucił. Wypada odrzucić, ale nie widać komu.
NARRATOR EN: Someone threw it. It would be polite to throw it back, if one could see to whom.
NARRATOR PL: Kręci się w miejscu, chociaż woda ją popycha.
NARRATOR EN: It spins on the spot, though the water is pushing it.
NARRATOR PL: Dzieci nie wróciły po nią. Ona wróciła po dzieci.
NARRATOR EN: The children did not come back for it. It came back for the children.
SKUTEK PL: Podpłynęła pod prąd i stanęła. Czeka na swoją kolej.
SKUTEK EN: It came to us against the current, and stopped. It is waiting for its turn.
SKUTEK PL: Zatrzymała się dokładnie przed wami. Ktoś wam ją podał.
SKUTEK EN: It has stopped directly in front of you. Someone has passed it to you.
SKUTEK PL: Przestała się kręcić. Teraz patrzy, o ile piłka może patrzeć.
SKUTEK EN: It has stopped turning. Now it is looking, in so far as a ball can look.


=== bigduck
CZAS: 16
TYTUŁ PL: WIELKA KACZKA
TYTUŁ EN: THE GREAT DUCK
OPIS PL: Dmuchana, dwa metry. Oddycha. Z boku ma zatyczkę.
OPIS EN: Inflatable, two metres tall. It is breathing. There is a plug in its side.
REGUŁA A PL: Największa z nich chce tylko, żeby ktoś ją przytulił.
REGUŁA A PL: Ona jest cała z powietrza. Nie zabierajcie jej go.
REGUŁA A EN: The largest of them only wants to be held.
REGUŁA A EN: She is made entirely of air. Do not take it from her.
REGUŁA B PL: Największa z nich od dawna wstrzymuje oddech. Pomóżcie jej.
REGUŁA B PL: Nie obejmujcie niczego, co jest od was większe.
REGUŁA B EN: The largest of them has been holding her breath for so long. Help her.
REGUŁA B EN: Embrace nothing that is larger than yourselves.
NARRATOR PL: Matka, jak sądzę. Proszę policzyć, ile jej dzieci macie na kolanach.
NARRATOR EN: The mother, I should think. Kindly count how many of her children you are holding.
NARRATOR PL: Zatyczka jest od zewnątrz. Komuś na tym zależało.
NARRATOR EN: The plug is on the outside. Someone saw to that.
NARRATOR PL: Wasze małe, żółte figurki umilkły na jej widok. Wcześniej też milczały, ale inaczej.
NARRATOR EN: Your small yellow effigies fell silent at the sight of her. They were silent before, but in another way.

* OPCJA PL: Przytulcie ją
  OPCJA EN: Embrace her
  SKUTEK PL: Pochyliła się nad wami. Długo patrzyła, ile was jest.
  SKUTEK EN: She bent down over you. For a long time she looked at how many you were.
  SKUTEK PL: Była cieplejsza, niż powinna. Coś w środku przytuliło się z drugiej strony.
  SKUTEK EN: She was warmer than she ought to have been. Something inside pressed itself against you in return.
  SKUTEK PL: Schyliła się bardzo powoli. Wybierała, komu przyjrzeć się najpierw.
  SKUTEK EN: She bent down very slowly. She was choosing whom to look at first.
* OPCJA PL: Wyciągnijcie zatyczkę
  OPCJA EN: Pull out the plug
  SKUTEK PL: Wydech trwał bardzo długo. Pod koniec przypominał słowo.
  SKUTEK EN: She breathed out for a very long time. Towards the end it resembled a word.
  SKUTEK PL: Powietrze pachniało latem sprzed wielu lat. Potem przestało.
  SKUTEK EN: The air smelled of a summer many years past. Then it did not.
  SKUTEK PL: Zapadła się w sobie. Oczy zostały na wierzchu do samego końca.
  SKUTEK EN: She folded in upon herself. Her eyes stayed uppermost to the very end.


=== clown
CZAS: 16
TYTUŁ PL: DMUCHANY KLAUN
TYTUŁ EN: THE INFLATABLE CLOWN
OPIS PL: Dmuchana maskotka basenu. Kołysze się i na coś czeka.
OPIS EN: The pool's inflatable mascot. It is rocking, and waiting for something.
REGUŁA A PL: Opowiedział żart. Niegrzecznie jest milczeć.
REGUŁA A PL: Maskotka jest tu po to, żeby było wesoło. Pilnuje tego.
REGUŁA A EN: He has told a joke. It is rude to say nothing.
REGUŁA A EN: The mascot is here to keep things cheerful. It sees to that.
REGUŁA B PL: On nie maluje sobie uśmiechu. Nie śmiejcie się z niego.
REGUŁA B PL: Klaun kołysze się tylko wtedy, gdy nikt się nie śmieje. Niech tak zostanie.
REGUŁA B EN: That smile is not painted on. Do not laugh at him.
REGUŁA B EN: The clown only rocks while no one is laughing. Let it stay that way.
NARRATOR PL: Ulubieniec najmłodszych. Nie da się go przewrócić. Próbowano.
NARRATOR EN: A favourite of the very young. It cannot be knocked over. It has been tried.
NARRATOR PL: Powietrze dopompowuje mu się co rano. Nikt nie wie kto.
NARRATOR EN: He is pumped up every morning. No one knows by whom.
NARRATOR PL: Obciążono go od dołu, żeby zawsze wstawał. Nie powiedziano czym.
NARRATOR EN: He was weighted at the bottom, so that he would always rise again. They never said with what.

* OPCJA PL: Zaśmiejcie się
  OPCJA EN: Laugh
  SKUTEK PL: Śmiał się z wami. Skończyliście wcześniej niż on.
  SKUTEK EN: He laughed along with you. You finished before he did.
  SKUTEK PL: Śmialiście się wszyscy. Tylko on wiedział z czego.
  SKUTEK EN: You all laughed. Only he knew at what.
  SKUTEK PL: Śmiech odbił się od płytek i wrócił o jeden głos bogatszy.
  SKUTEK EN: The laughter came back from the tiles, richer by one voice.
* OPCJA PL: Zachowajcie powagę
  OPCJA EN: Keep a straight face
  SKUTEK PL: Przestał się kołysać. Potem mrugnął, a oczy miał przecież namalowane.
  SKUTEK EN: He stopped rocking. Then he blinked, though the eyes were only painted on.
  SKUTEK PL: Stanął prosto. Pierwszy raz od lat ktoś potraktował go poważnie.
  SKUTEK EN: He stood up straight. For the first time in years, someone had taken him seriously.
  SKUTEK PL: Zapadła cisza. Klaun zamknął oczy, jakby coś zapisywał.
  SKUTEK EN: There was silence. The clown closed his eyes, as if making a note of something.





# ======================================================================
#  REGUŁY RZEKI: hasła, które naprowadzają na regułę końca gry.
# ======================================================================
=== REGUŁY RZEKI

RAZEM PL: Jedna odpowiedź wystarczy dla wszystkich.
RAZEM PL: Nikt nie wypłynie bez reszty. Nikt bez reszty nie zostanie.
RAZEM PL: Liczę was jako jedno.
RAZEM EN: One answer will do for all of you.
RAZEM EN: No one leaves without the others. No one stays without them.
RAZEM EN: I count you as one.
JEDEN PL: Na brzegu stoi jedno krzesło.
JEDEN PL: Drzwi otworzą się raz, dla tego, kto niesie najwięcej.
JEDEN PL: Pozostali posłużą za wodę.
JEDEN EN: There is one chair on the shore.
JEDEN EN: The door opens once, for whoever carries the most.
JEDEN EN: The rest will serve as the water.

PIEKŁO PL: Woda robi się cieplejsza. Dla wszystkich.
PIEKŁO PL: Za zakrętem nie ma basenu. Jest tylko boczne wyjście, żółte.
PIEKŁO PL: Kaczki nie pomogą. Tam, dokąd płyniecie, się topią.
PIEKŁO EN: The water is growing warmer. For everyone.
PIEKŁO EN: There is no pool around the corner. There is only a side exit, a yellow one.
PIEKŁO EN: The ducks will not help. Where you are going, they melt.



`;
