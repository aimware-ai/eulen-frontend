// The Arabic test file (make.py): Typst writes each Arabic word's text in logical order, as a word
// processor's export does, so the reader's find and selection can be tested on Arabic text.
#set page(paper: "a4", margin: 2cm)
#set text(font: "Arial", size: 14pt, lang: "ar", dir: rtl)
#set heading(numbering: none)
= المحاضرة الرابعة: الديناميكا الحرارية
تقدّم هذه المحاضرة قوانين الديناميكا الحرارية والآلات التي تخضع لها، مثل محرك Carnot.
#pagebreak()
== ١. القانون الأول
الطاقة لا تفنى ولا تُستحدث. يساوي التغير في الطاقة الداخلية للنظام الحرارةَ المضافة إليه ناقصًا الشغل الذي يبذله.

تعتمد كفاءة محرك كارنو على درجتي حرارة مستودعيه فقط، وتبلغ نحو 40% في هذا المثال.
#pagebreak()
== ٢. الإنتروبيا
لا تتناقص الإنتروبيا في نظام معزول أبدًا.
