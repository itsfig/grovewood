/* The new heroes at work: every skill's animation, with your look, your outfit and your tool.
   The pictures are in art/hero/act, one layer in each (its frames side by side: 12, or n in ACT_ART). heroAct() puts the ones you're wearing together,
   in your colours, into one picture for behind and one for in front of whatever is in the hero's hands. actFrame() plays it so
   the tool lands exactly when the game counts the hit. Made by tools outside this repo; ACT_ART below is their list of layers. */
const ACT_ART = {
  cooking: {"m":{"x":254,"y":264,"w":378,"h":358,"ref":[81.274,15.438,26.0],"core":[[4,0,0,233,133,145,130,0],[1,0,135,207,315,0,43,1],[5,0,452,148,128,230,135,0],[2,0,582,140,98,49,32,1],[3,0,682,117,73,41,121,1],[0,1406,682,87,160,3,135,1],[6,0,844,64,80,140,178,1]],"one":{"7":[105,67,54,60,1],"8":[160,103,36,0,0],"9":[207,315,0,43,1],"10":[135,180,31,136,0]},"combo":{"00":[0,1,2,3,4,5,6],"01":[0,1,7,3,8,4,5,6],"10":[9,2,10,4,5,6],"11":[9,7,10,8,4,5,6]},"swap":{}},"f":{"x":254,"y":261,"w":378,"h":361,"ref":[80.975,14.531,24.859],"core":[[4,0,0,233,133,145,133,0],[1,0,135,207,317,0,44,1],[5,0,454,148,128,230,138,0],[2,0,584,147,114,37,40,1],[3,0,700,116,68,41,129,1],[0,1394,700,89,162,1,138,1],[6,0,864,64,80,140,181,1]],"one":{"7":[147,90,37,64,1],"8":[161,103,36,0,0],"9":[207,317,0,44,1],"10":[135,180,31,139,0]},"combo":{"00":[0,1,2,3,4,5,6],"01":[0,1,7,3,8,4,5,6],"10":[9,2,10,4,5,6],"11":[9,7,10,8,4,5,6]},"swap":{}}},
  crafting: {"m":{"x":255,"y":267,"w":215,"h":354,"ref":[77.557,20.625,31.047],"core":[[0,0,0,215,354,0,0,1],[2,0,356,34,85,137,121,0]],"one":{"1":[70,45,106,197,0],"3":[54,101,136,108,0],"4":[70,45,106,197,0],"5":[70,45,106,197,0],"6":[70,45,106,197,0],"7":[52,100,137,108,0]},"combo":{"":[0,1,2,3]},"swap":{"bone_wolf":{"1":4},"bone_bear":{"1":5},"bone_shadow":{"1":6},"steel_leather":{"3":7},"steel_wolf":{"1":4,"3":7},"steel_bear":{"1":5,"3":7},"steel_shadow":{"1":6,"3":7}}},"f":{"x":254,"y":274,"w":217,"h":347,"ref":[78.534,19.422,27.984],"core":[[0,0,0,217,347,0,0,1],[2,0,349,44,83,139,117,0]],"one":{"1":[68,45,109,191,0],"3":[67,99,138,104,0],"4":[68,45,109,191,0],"5":[68,45,109,191,0],"6":[68,45,109,191,0],"7":[67,98,138,105,0]},"combo":{"":[0,1,2,3]},"swap":{"bone_wolf":{"1":4},"bone_bear":{"1":5},"bone_shadow":{"1":6},"steel_leather":{"3":7},"steel_wolf":{"1":4,"3":7},"steel_bear":{"1":5,"3":7},"steel_shadow":{"1":6,"3":7}}}},
  faith: {"m":{"x":295,"y":247,"w":255,"h":374,"ref":[82.458,15.281,27.375],"core":[[1,0,0,220,357,35,17,1],[2,0,359,142,101,29,0,1],[0,0,462,133,165,12,119,1],[4,0,629,112,94,125,100,1],[3,0,725,108,62,32,96,1]],"one":{"5":[216,357,39,17,1],"6":[229,266,0,101,1],"7":[112,93,125,100,1]},"combo":{"0":[0,1,2,3,4],"1":[5,6,2,7]},"swap":{}},"f":{"x":295,"y":252,"w":255,"h":369,"ref":[84.149,13.312,23.844],"core":[[1,0,0,215,355,40,14,1],[2,0,357,150,116,15,0,1],[0,0,475,132,165,13,116,1],[4,0,642,112,94,125,95,1],[3,0,738,105,57,33,99,1]],"one":{"5":[213,355,42,14,1],"6":[229,266,0,96,1],"7":[112,93,125,95,1]},"combo":{"0":[0,1,2,3,4],"1":[5,6,2,7]},"swap":{}}},
  fletching: {"m":{"x":245,"y":251,"w":228,"h":370,"ref":[81.445,15.203,26.016],"core":[[2,0,0,188,347,40,23,1],[3,0,349,145,109,70,11,1],[1,0,460,133,106,0,264,0],[4,0,568,129,80,95,156,1],[8,0,650,120,75,103,145,0],[5,0,727,117,82,55,99,1],[0,0,811,95,167,23,83,1],[9,1142,811,77,61,103,156,1],[6,0,980,40,46,184,190,1],[7,482,980,36,110,186,126,0]],"one":{"10":[129,80,95,156,0],"11":[40,46,184,190,0],"12":[77,61,103,156,0],"13":[89,52,76,51,1],"14":[153,86,54,0,0]},"combo":{"00":[0,1,2,3,4,5,6,7,8,9],"01":[0,1,2,3,10,5,11,7,8,12],"10":[0,1,2,13,4,5,14,6,7,8,9],"11":[0,1,2,13,10,5,14,11,7,8,12]},"swap":{}},"f":{"x":245,"y":251,"w":228,"h":370,"ref":[81.073,14.953,26.391],"core":[[2,0,0,188,350,40,20,1],[3,0,352,154,121,52,16,1],[1,0,475,133,106,0,264,0],[4,0,583,129,80,95,156,1],[8,0,665,120,75,103,145,0],[5,0,742,116,77,55,103,1],[0,0,821,96,144,16,109,1],[9,1154,821,77,61,103,156,1],[6,0,967,40,46,184,190,1],[7,482,967,36,110,186,126,0]],"one":{"10":[129,80,95,156,0],"11":[40,46,184,190,0],"12":[77,61,103,156,0],"13":[150,96,52,41,1],"14":[153,86,54,0,0]},"combo":{"00":[0,1,2,3,4,5,6,7,8,9],"01":[0,1,2,3,10,5,11,7,8,12],"10":[0,1,2,13,4,5,14,6,7,8,9],"11":[0,1,2,13,10,5,14,11,7,8,12]},"swap":{}}},
  harpoon: {"m":{"n":15,"x":249,"y":209,"w":404,"h":414,"ref":[79.266,16.75,28.141],"core":[],"one":{"0":[404,410,0,4,1],"1":[255,135,48,3,1],"2":[258,134,44,0,0],"3":[166,367,237,27,0],"4":[264,194,56,99,1],"5":[180,361,221,29,0]},"combo":{"00":[0,1,3],"01":[0,4,1,3],"10":[0,2,3],"11":[0,4,2,3]},"swap":{"harpoon_reinforced":{"3":5}},"f":"harpoon3"},"f":{"n":15,"x":241,"y":203,"w":354,"h":421,"ref":[78.687,15.891,28.375],"core":[],"one":{"0":[354,398,0,23,1],"1":[176,142,65,25,1],"2":[197,150,58,0,0],"3":[111,386,243,23,0],"4":[189,219,64,92,1],"5":[126,382,227,24,0]},"combo":{"00":[0,1,3],"01":[0,4,1,3],"10":[0,2,3],"11":[0,4,2,3]},"swap":{"harpoon_reinforced":{"3":5}},"f":"harpoon3"}},
  jewel: {"m":{"x":300,"y":247,"w":234,"h":374,"ref":[82.3,15.406,27.484],"core":[[1,0,0,210,351,24,23,1],[2,0,353,130,108,44,0,1],[0,0,463,128,161,0,118,1],[6,0,626,103,104,127,59,0],[3,1238,626,101,62,27,98,1],[7,0,732,48,53,116,117,1],[5,578,732,32,44,202,165,1],[4,964,732,12,62,214,157,0]],"one":{"8":[139,101,95,112,0],"9":[32,44,202,165,0],"10":[48,53,116,117,0],"11":[89,61,45,41,0]},"combo":{"00":[0,1,2,3,4,5,6,7],"01":[0,1,2,8,3,4,9,6,10],"10":[0,1,2,3,11,4,5,6,7],"11":[0,1,2,8,3,11,4,9,6,10]},"swap":{}},"f":{"x":302,"y":253,"w":232,"h":368,"ref":[83.942,13.594,23.688],"core":[[1,0,0,205,348,27,20,1],[2,0,350,147,119,18,0,1],[0,0,471,126,162,0,113,1],[6,0,635,103,104,125,53,0],[3,1238,635,98,57,26,97,1],[7,0,741,48,53,114,111,1],[5,578,741,32,44,200,159,1],[4,964,741,12,62,212,151,0]],"one":{"8":[139,101,93,106,0],"9":[32,44,200,159,0],"10":[48,53,114,111,0],"11":[101,64,30,30,0]},"combo":{"00":[0,1,2,3,4,5,6,7],"01":[0,1,2,8,3,4,9,6,10],"10":[0,1,2,3,11,4,5,6,7],"11":[0,1,2,8,3,11,4,9,6,10]},"swap":{}}},
  logging: {"m":{"x":135,"y":149,"w":483,"h":472,"ref":[81.763,16.422,25.359],"core":[[1,0,0,372,379,80,93,1],[3,0,381,337,306,139,94,1],[5,0,689,294,255,92,95,1],[0,0,946,234,369,0,8,1],[2,0,1317,217,178,152,33,1]],"one":{"4":[466,402,16,1,0],"6":[129,97,164,263,0],"7":[372,379,80,93,1],"8":[137,77,213,134,1],"9":[201,118,159,95,0],"10":[370,379,82,93,1],"11":[266,156,78,164,1],"12":[370,379,82,93,1],"13":[466,402,16,1,0],"14":[466,402,16,1,0],"15":[466,402,16,1,0],"16":[466,403,14,3,0],"17":[467,405,13,2,0],"18":[470,407,13,0,0]},"combo":{"000":[0,1,2,3,4,5],"001":[0,1,6,2,3,4,5],"010":[0,7,8,3,9,4,5],"011":[0,7,6,8,3,9,4,5],"100":[10,11,2,4,5],"101":[10,11,6,2,4,5],"110":[12,11,8,9,4,5],"111":[12,11,6,8,9,4,5]},"swap":{"axe_iron":{"4":13},"axe_steel":{"4":14},"axe_mithril":{"4":15},"axe_moonsilver":{"4":16},"axe_emberforged":{"4":17},"axe_starmetal":{"4":18}}},"f":{"x":129,"y":151,"w":482,"h":470,"ref":[83.777,13.672,20.625],"core":[[1,0,0,379,428,83,42,1],[3,0,430,376,306,102,96,1],[5,0,738,281,255,99,97,1],[2,0,995,224,153,149,88,1],[0,0,1150,220,361,0,3,1]],"one":{"4":[457,400,25,2,0],"6":[137,98,165,264,0],"7":[209,122,149,119,1],"8":[195,124,166,85,0],"9":[374,428,88,42,1],"10":[268,150,84,174,1],"11":[224,153,149,88,1],"12":[457,400,25,2,0],"13":[457,400,25,2,0],"14":[457,400,25,2,0],"15":[457,402,23,3,0],"16":[458,403,22,3,0],"17":[459,407,23,0,0]},"combo":{"000":[0,1,2,3,4,5],"001":[0,1,6,2,3,4,5],"010":[0,1,7,3,8,4,5],"011":[0,1,6,7,3,8,4,5],"100":[9,10,11,4,5],"101":[9,10,6,11,4,5],"110":[9,10,7,8,4,5],"111":[9,10,6,7,8,4,5]},"swap":{"axe_iron":{"4":12},"axe_steel":{"4":13},"axe_mithril":{"4":14},"axe_moonsilver":{"4":15},"axe_emberforged":{"4":16},"axe_starmetal":{"4":17}}}},
  mining: {"m":{"x":96,"y":128,"w":545,"h":493,"ref":[81.763,16.422,25.359],"core":[[1,0,0,372,379,119,114,1],[3,0,381,337,306,178,115,1],[5,0,689,294,255,131,116,1],[0,0,946,234,369,39,29,1],[2,0,1317,217,178,191,54,1]],"one":{"4":[539,435,6,0,0],"6":[372,379,119,114,1],"7":[150,64,195,164,1],"8":[192,115,206,109,0],"9":[370,379,121,114,1],"10":[266,250,117,185,1],"11":[217,178,191,54,1],"12":[370,379,121,114,1],"13":[539,435,6,0,0],"14":[539,435,6,0,0],"15":[539,435,6,0,0],"16":[541,435,2,0,0],"17":[540,433,2,1,0],"18":[543,435,0,0,0]},"combo":{"00":[0,1,2,3,4,5],"01":[0,6,7,3,8,4,5],"10":[9,10,11,4,5],"11":[12,10,7,8,4,5]},"swap":{"iron":{"4":13},"steel":{"4":14},"mithril":{"4":15},"moonsilver":{"4":16},"emberforged":{"4":17},"starmetal":{"4":18}}},"f":{"x":98,"y":133,"w":538,"h":488,"ref":[83.777,13.672,20.625],"core":[[1,0,0,379,428,114,60,1],[3,0,430,376,306,133,114,1],[5,0,738,281,255,130,115,1],[2,0,995,224,153,180,106,1],[0,0,1150,220,361,31,21,1]],"one":{"4":[532,435,6,0,0],"6":[379,428,114,60,1],"7":[160,78,182,158,1],"8":[192,114,202,103,0],"9":[374,428,119,60,1],"10":[267,238,116,192,0],"11":[224,153,180,106,1],"12":[374,428,119,60,1],"13":[532,435,6,0,0],"14":[532,435,6,0,0],"15":[532,435,6,0,0],"16":[536,435,1,0,0],"17":[533,433,2,1,0],"18":[535,435,0,0,0]},"combo":{"00":[0,1,2,3,4,5],"01":[0,6,7,3,8,4,5],"10":[9,10,11,4,5],"11":[12,10,7,8,4,5]},"swap":{"iron":{"4":13},"steel":{"4":14},"mithril":{"4":15},"moonsilver":{"4":16},"emberforged":{"4":17},"starmetal":{"4":18}}}},
  net: {"m":{"n":12,"x":267,"y":279,"w":388,"h":389,"ref":[79.266,16.75,28.141],"core":[],"one":{"0":[331,368,0,0,1],"1":[154,127,75,0,1],"2":[159,110,70,14,0],"3":[198,185,190,204,0],"4":[194,130,47,157,1]},"combo":{"00":[0,1,3],"01":[0,4,1,3],"10":[0,2,3],"11":[0,4,2,3]},"swap":{},"f":"net3"},"f":{"n":12,"x":273,"y":304,"w":487,"h":364,"ref":[78.687,15.891,28.375],"core":[],"one":{"0":[307,359,0,1,1],"1":[140,106,54,1,1],"2":[147,100,66,0,0],"3":[308,185,179,179,0],"4":[169,118,51,164,1]},"combo":{"00":[0,1,3],"01":[0,4,1,3],"10":[0,2,3],"11":[0,4,2,3]},"swap":{},"f":"net3"}},
  pick: {"m":{"x":300,"y":250,"w":304,"h":371,"ref":[82.281,15.438,27.547],"core":[[1,0,0,283,355,21,16,1],[2,0,357,243,146,9,0,1],[0,0,505,181,169,0,121,1],[4,0,676,179,58,125,155,1],[3,0,736,164,93,22,99,1]],"one":{"5":[103,148,48,177,0],"6":[283,355,21,16,1],"7":[231,252,4,90,1],"8":[187,97,30,72,0]},"combo":{"00":[0,1,2,3,4],"01":[5,6,2,7,4],"10":[0,1,8,2,3,4],"11":[5,6,8,2,7,4]},"swap":{}},"f":{"x":301,"y":255,"w":303,"h":366,"ref":[83.673,13.75,23.391],"core":[[1,0,0,278,354,25,12,1],[2,0,356,241,158,3,0,1],[0,0,516,180,170,0,117,1],[4,0,688,179,58,124,150,1],[3,0,748,158,86,23,100,1]],"one":{"5":[103,148,47,172,0],"6":[278,354,25,12,1],"7":[231,241,3,96,1],"8":[187,97,29,67,0]},"combo":{"00":[0,1,2,3,4],"01":[5,6,2,7,4],"10":[0,1,8,2,3,4],"11":[5,6,8,2,7,4]},"swap":{}}},
  pole: {"m":{"n":18,"x":253,"y":158,"w":339,"h":463,"ref":[79.266,16.75,28.141],"core":[],"one":{"0":[333,462,4,1,1],"1":[174,151,9,29,1],"2":[192,114,0,61,0],"4":[119,186,95,126,1],"5":[298,321,41,0,0]},"combo":{"00":[0,1,3],"01":[0,4,1,3],"10":[0,2,3],"11":[0,4,2,3]},"swap":{"pole_reinforced":{"3":5}},"f":"pole4"},"f":{"n":18,"x":236,"y":154,"w":335,"h":468,"ref":[78.687,15.891,28.375],"core":[],"one":{"0":[334,466,0,2,1],"1":[190,197,15,27,1],"2":[199,108,8,68,0],"4":[111,172,106,143,1],"5":[311,330,24,0,0]},"combo":{"00":[0,1,3],"01":[0,4,1,3],"10":[0,2,3],"11":[0,4,2,3]},"swap":{"pole_reinforced":{"3":5}},"f":"pole4"}},
  smithing: {"m":{"x":179,"y":223,"w":432,"h":398,"ref":[81.348,15.406,25.484],"core":[[1,0,0,237,363,89,35,1],[7,0,365,225,181,96,90,1],[2,0,548,177,120,126,24,1],[0,0,670,142,147,76,112,1],[3,0,819,136,89,128,118,1],[4,0,910,121,124,268,172,0],[5,1454,910,34,36,283,186,1]],"one":{"6":[432,283,0,0,0],"8":[85,48,234,182,0],"9":[38,39,281,185,0],"10":[244,183,84,90,0],"11":[229,185,94,88,0],"12":[151,65,136,50,0],"13":[237,363,89,35,1],"14":[150,188,122,132,0],"15":[421,280,6,4,0]},"combo":{"000":[0,1,2,3,4,5,6,7],"001":[0,1,2,8,3,4,9,10,6,11],"010":[0,1,2,3,12,4,5,6,7],"011":[0,1,2,8,3,12,4,9,10,6,11],"100":[13,2,14,4,5,6,7],"101":[13,2,14,8,4,9,10,6,11],"110":[13,2,14,12,4,5,6,7],"111":[13,2,14,8,12,4,9,10,6,11]},"swap":{"hammer_ornate":{"6":15}}},"f":{"x":179,"y":223,"w":432,"h":398,"ref":[80.939,14.484,25.531],"core":[[1,0,0,237,365,89,33,1],[7,0,367,225,181,96,90,1],[2,0,550,177,136,119,28,1],[0,0,688,150,148,68,112,1],[3,0,838,135,83,128,124,1],[4,0,923,121,124,268,172,0],[5,1454,923,34,36,283,186,1]],"one":{"6":[432,283,0,0,0],"8":[85,48,234,182,0],"9":[38,39,281,185,0],"10":[244,183,84,90,0],"11":[229,185,94,88,0],"12":[155,65,132,44,0],"13":[237,365,89,33,1],"14":[150,188,122,132,0],"15":[421,280,6,4,0]},"combo":{"000":[0,1,2,3,4,5,6,7],"001":[0,1,2,8,3,4,9,10,6,11],"010":[0,1,2,3,12,4,5,6,7],"011":[0,1,2,8,3,12,4,9,10,6,11],"100":[13,2,14,4,5,6,7],"101":[13,2,14,8,4,9,10,6,11],"110":[13,2,14,12,4,5,6,7],"111":[13,2,14,8,12,4,9,10,6,11]},"swap":{"hammer_ornate":{"6":15}}}}
};
const ACT_AT = {"cooking":{"at":[[560,492],[545,485],[568,492],[562,490],[548,494],[564,452],[557,415],[553,448],[564,494],[568,494],[556,487],[560,490]],"tilt":[0,-1,1,0,0,-10,-14,-5,2,0,-1,0]},"fletching":{"wood":[[449,468],[449,468],[449,468],[449,468],[449,468],[449,468],[449,468],[449,468],[449,468],[449,468],[449,468],[449,468]],"edge":[[430,434],[427,428],[422,420],[419,415],[418,413],[424,419],[434,426],[443,432],[447,435],[445,429],[439,427],[432,432]]},"faith":{"at":[[440,431],[439,421],[439,402],[444,385],[451,381],[462,377],[478,371],[496,363],[512,355],null,null,null],"rot":[11,4,-11,-25,-26,-23,-21,-17,-11,-11,-8,2]},"pick":{"at":[null,null,null,null,null,null,null,null,[590,450],[468,422],[431,430],null]},"pole":{"m":{"tip":[[517,258],[478,196],[303,183],[300,163],[416,164],[585,246],[568,325],[556,326],[552,295],[521,247],[510,233],[515,237],[463,221],[514,238],[481,227],[538,270],[554,296],[473,232]]},"f":{"tip":[[505,259],[475,193],[284,174],[266,160],[399,161],[565,250],[555,328],[559,322],[545,297],[512,249],[507,233],[503,232],[453,224],[497,239],[478,232],[521,270],[550,300],[465,230]]}},"net":{"m":{"at":[[505,516],[514,538],[499,588],[510,598],[508,599],[509,601],[530,576],[545,548],[554,533],[527,521],[505,519],[505,517]]},"f":{"at":[[515,516],[512,543],[484,608],[492,616],[490,620],[490,620],[509,584],[518,558],[536,532],[512,523],[513,519],[510,518]]}},"harpoon":{"m":{"at":[[585,319],[563,337],[556,251],[526,245],[524,241],[538,462],[620,574],[647,596],[638,592],[625,581],[604,533],[599,471],[588,351],[569,328],[591,330]],"rot":[-28,-27,-37,-42,-42,34,45,46,44,42,28,14,-20,-25,-25]},"f":{"at":[[589,314],[571,332],[561,240],[526,236],[526,230],[526,478],[547,591],[559,607],[560,597],[567,582],[542,537],[563,500],[584,356],[573,332],[576,344]],"rot":[-28,-27,-37,-41,-39,34,47,48,45,39,28,17,-20,-24,-24]}},"smithing":{"strike":[590,505]}};
const ACT_TREE = {"normal":25.3,"oak":13.7,"willow":24.9,"maple":25.3,"spruce":24.4,"yew":22.2,"cedar":24.6,"redwood":16.3};
const ACT_ROCK = {"coal":6.7,"copper":7.1,"ember":13.5,"gold":7.5,"iron":8.7,"mith":21.5,"moon":15.5,"silver":7.7,"star":14.1,"tin":9.3};

/* ms: how long each frame is shown. hit: the moment in the loop the tool lands (ms). every: 'swing' = one loop a swing; 'try' = whole loops
   for each try, the last one landing with it. rest: the frame that waits when there's time over. x: where the picture starts in the scene.
   wear: which outfit pieces are on (in the order of the art's own list). front: how many layers go in front of what's in the hands */
const METAL_ART = { bronze: 'bronze', iron: 'iron', steel: 'steel', mith: 'mithril', moon: 'moonsilver', ember: 'emberforged', star: 'starmetal' };
const actMetal = id => METAL_ART[(id || '').split('_').pop()] || 'bronze';
const ACTS = {
  logging:   { ms: [130, 90, 70, 70, 70, 170, 40, 40, 180, 110, 80, 80], hit: 680, every: "swing", front: 0, x: a => ACT_TREE[a?.id] ?? 25, wear: l => [l.body === 'body_flannel', l.head === 'hat_trapper', l.waist === 'belt_utility'], tool: l => l.mainHand && 'axe_' + actMetal(l.mainHand), hold: 2 },
  mining:    { ms: [130, 90, 70, 70, 70, 170, 40, 40, 180, 110, 80, 80], hit: 680, every: 'swing', front: 0, x: a => ACT_ROCK[(a?.look?.img || '').match(/rock2-(\w+)/)?.[1]] ?? 9, wear: l => [l.body === 'mine_overalls', l.head === 'mine_helmet'], tool: l => l.mainHand && actMetal(l.mainHand), hold: 2 },
  smithing:  { ms: [150, 80, 80, 80, 70, 160, 60, 50, 100, 60, 90, 100], hit: 740, every: 'swing', front: 0, x: () => -2.6, wear: l => [l.body === 'smith_apron', l.head === 'smith_goggles', l.hands === 'smith_gloves'], tool: l => l.mainHand && (l.mainHand === 'hammer_ornate' ? 'hammer_ornate' : 'hammer'), hold: 2 },
  cooking:   { ms: [340, 140, 120, 110, 130, 60, 230, 110, 80, 100, 150, 200], hit: 1240, every: 'try', front: 2, x: () => 9.1, wear: l => [l.body === 'chef_apron', l.head === 'chef_hat'] },
  net:       { ms: [140, 120, 120, 140, 160, 160, 120, 110, 130, 150, 150, 140], hit: 970, every: 'try', once: true, rest: 4, front: 1, x: () => 25, wear: l => [l.head === 'fish_hat', l.hands === 'fish_gloves'] },
  pole:      { ms: [200, 110, 110, 140, 70, 70, 130, 140, 1020, 120, 120, 120, 110, 150, 150, 140, 130, 140], hit: 2360, every: 'try', once: true, rest: 8, front: 0, x: () => 9.1, wear: l => [l.head === 'fish_hat', l.hands === 'fish_gloves'], tool: l => l.mainHand === 'fish_pole2' ? 'pole_reinforced' : 'pole' },
  harpoon:   { ms: [160, 100, 110, 120, 200, 70, 90, 150, 140, 100, 100, 100, 100, 100, 120], hit: 790, every: 'try', once: true, front: 1, x: () => 14, wear: l => [l.head === 'fish_hat', l.hands === 'fish_gloves'], tool: l => l.mainHand === 'fish_harpoon2' ? 'harpoon_reinforced' : 'harpoon' },
  fletching: { ms: [230, 120, 100, 100, 140, 90, 80, 80, 130, 90, 110, 130], hit: 940, every: 'try', front: 2, skip: 3, x: () => 49.7, wear: l => [l.head === 'fletch_hat', l.hands === 'fletch_gloves'], tool: l => l.mainHand && 'knife', hold: 2 },
  faith:     { ms: [310, 140, 150, 260, 140, 140, 140, 160, 230, 280, 140, 150], hit: 1860, every: 'try', once: true, front: 1, x: () => 11.4, wear: l => [l.body === 'faith_robes'] },
  jewel:     { ms: [110, 100, 100, 80, 70, 70, 60, 50, 100, 90, 110, 110], hit: 640, every: 'swing', back: 1, x: () => 1.7, wear: l => [l.head === 'jewel_glass', l.hands === 'jewel_gloves'] },
  crafting:  { ms: [180, 130, 130, 140, 160, 200, 220, 160, 140, 130, 140, 180], hit: 1760, every: 'try', x: () => 30, wear: () => [], tool: l => (l.mainHand === 'needle_bone' ? 'bone_' : 'steel_') + ((vs === 'crafting' && shown()?.look?.hide) || 'leather') },   // the hide in the hands is the one you're working on
  pick:      { ms: [560, 140, 120, 110, 100, 100, 110, 90, 90, 90, 130, 150], hit: 1330, every: 'try', once: true, front: 1, x: () => 29, wear: l => [l.head === 'pick_mask', l.body === 'pick_robe'] },
};
const ACT_S = .335, ACT_Y = 203 - 620 * ACT_S;   // the size of the art in the scene, and where its top is: feet on the ground line
const actKey = (sk, a, ld = loadout(sk)) => sk === 'strength' || sk === 'dexterity' ? 'war' + warKind(ld, sk) : sk === 'pickpocketing' ? 'pick' : sk === 'fishing' ? (/harpoon/.test(a?.tool || '') ? 'harpoon' : /pole/.test(a?.tool || '') ? 'pole' : 'net') : ACTS[sk] ? sk : '';
const actHas = sk => typeof sk === 'string' && (sk === 'strength' || sk === 'dexterity' || !!ACT_ART[actKey(sk, sk === vs ? shown() : null)]);   // is this skill's new art in the game?
const actS = K => ACTS[K].s || ACT_S;   // the storybook heroes have a size of their own
const actPt = (K, p, a) => ({ x: ACTS[K].x(a) + p[0] * actS(K), y: 203 - (620 - p[1]) * actS(K) });   // a point of the art, in the scene

/* where the tool lands: the chips fly from here, and the tap circle sits on it */
function actSpot(sk, a) {
  if (!actHas(sk)) return null; const K = actKey(sk, a), x = ACTS[K].x(a);
  const st = typeof storySpot === 'function' && storySpot(sk, a); if (st) return { x: st.x, y: (st.y / 2.4) + '%' };   // the storybook look (js/ui.js)
  const p = K === 'logging' ? { x: x + 202, y: 160 } : K === 'mining' ? { x: x + 201, y: 154 } : K === 'cooking' ? actPt(K, ACT_AT.cooking.at[0]) : K === 'jewel' ? actPt(K, [521, 484]) : K === 'crafting' ? actPt(K, [411, 469]) : K === 'faith' ? { x: BASIN.x + BASIN.w / 2, y: 142 } : K === 'net' ? { x: actPt(K, actAt(K).at[4]).x, y: 192 } : K === 'pole' ? { x: 243.6, y: 194 } : K === 'harpoon' ? actPt(K, actAt(K).at[7]) : null;
  return p && { x: p.x, y: (p.y / 2.4) + '%' };
}

/* ---------- putting the hero together ---------- */
const actAt = K => ACT_AT[K][S.look?.h === 'f' ? 'f' : 'm'];   // Fishing: where the tool is in each frame, for the hero you play
const ACT_KEEP = 14, ACT_OPEN = 3, actPics = new Map();   // finished pictures: key -> { back, front } addresses, the last few kept
const actUrl = cv => new Promise((ok, no) => cv.toBlob(b => b ? ok(URL.createObjectURL(b)) : no(new Error('picture')), 'image/png'));
function actPlan(K, look, ld) {
  if (K.startsWith('war')) { const P = warPlan(K, look, ld); if (typeof darkNow === 'function' && darkNow()) P.key += '|night:' + fightLight(); return P; }   // fights: js/war.js
  const C = ACTS[K], A = ACT_ART[K][look.h], bits = C.wear(ld).map(v => v ? 1 : 0).join(''), tool = C.tool ? C.tool(ld) : 'yes', sw = A.swap[tool] || {};
  let ids = A.combo[bits].map(n => sw[n] ?? n), n = ids.length; const back = C.back ?? (C.front ? n - C.front : n);
  if (C.skip) ids = ids.map((id, i) => i === n - C.skip ? -1 : id);   // Fletching: the wood is put in by what's being made
  if (!tool && C.hold) ids = ids.map((id, i) => i === n - C.hold ? -1 : id);   // no tool yet: empty hands
  return { A, ids, back, key: [K, LK.lookKey(look), bits, tool].join('|') };
}
/* N: how many frames. 1 is quick: the hero standing there, shown while the whole animation is being made (heroAct) */
async function actMake(K, look, ld, N) {
  const P = actPlan(K, look, ld), dark = /\|night:(\w+)$/.exec(P.key)?.[1], { A, ids, back } = P; N ||= A.n || 12; const key = N > 1 ? P.key : P.key + '|1'; let p = actPics.get(key); if (p) { actPics.delete(key); actPics.set(key, p); if (p.url && !p.img) p.ready = actOpen(p).then(() => p); return p; }
  p = { key, url: null, ready: null, p: P.p }; actPics.set(key, p);
  p.ready = (async () => {
    let cvs; if (P.war) cvs = await warDraw(P, look, N); else {
    const src = `art/hero/act/${A.f || K}-${look.h}`, core = Object.fromEntries(A.core.map(r => [r[0], r])), want = ids.filter(n => n >= 0), solo = want.filter(n => !core[n] && A.one[n]);
    const load = u => LK.load(u + '.webp'), [ci, cm, ...rest] = await Promise.all([A.core.length ? load(src) : null, A.core.some(r => r[7]) ? load(src + '-mask') : null, ...solo.flatMap(n => [load(`${src}-${n}`), A.one[n][4] ? load(`${src}-${n}-mask`) : null])]);
    cvs = [LK.canvas(A.w * N, A.h), back < ids.length ? LK.canvas(A.w * N, A.h) : null]; const cx = cvs.map(c => c?.getContext('2d'));
    for (const [i, n] of ids.entries()) {
      const c = core[n], o = A.one[n], g = cx[i < back ? 0 : 1]; if (n < 0 || !c && !o) continue; if (N > 1 && i) await actRest(0);   // a breath between the parts, so the game never freezes
      let cv, w, h, dx, dy;
      if (c) { [, , , w, h, dx, dy] = c; cv = LK.layer(ci, c[7] ? cm : null, c[1], c[2], w * N, h, look, A.ref); } else { [w, h, dx, dy] = o; const q = solo.indexOf(n) * 2; cv = LK.layer(rest[q], rest[q + 1], 0, 0, w * N, h, look, A.ref); }
      for (let f = 0; f < N; f++) g.drawImage(cv, f * w, 0, w, h, f * A.w + dx, dy, w, h);
      cv.width = 0;   // give the memory back right away
    } }
    if (dark) LK.relight(cvs[0], dark, 1.27);
    p.url = [await actUrl(cvs[0]), cvs[1] ? await actUrl(cvs[1]) : '']; cvs.forEach(c => { if (c) c.width = 0; });
    await actOpen(p);
    return p;
  })();
  p.ready.catch(() => { if (actPics.get(key) === p) actPics.delete(key); });
  for (const [k, v] of actPics) { if (actPics.size <= ACT_KEEP) break; if (k !== key && v.url && !document.querySelector(`[data-act="${CSS.escape(k)}"]`)) { actPics.delete(k); v.url.forEach(u => u && URL.revokeObjectURL(u)); } }
  return p;
}
/* loads a finished picture into memory, ready to show. Only the last few stay open; the others are kept packed (about 2 MB each) */
function actOpen(p) {
  p.img = []; const r = Promise.all(p.url.filter(Boolean).map(u => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = u; p.img.push(i); })));
  [...actPics.values()].filter(q => q.img && q !== p).reverse().slice(ACT_OPEN - 1).forEach(q => { q.img = null; });
  return r;
}
/* things that stand in the scene with the hero: [picture, x, y, w, h in the art] */
const ACT_PROP = { smithing: ['anvil', 479, 507, 261, 113], cooking: ['stove', 474, 523, 176, 98], jewel: ['bench', 469, 465, 280, 155] };
const actProp = K => { const q = ACT_PROP[K]; if (!q) return ''; const p = actPt(K, [q[1], q[2]]); return `<image href="art/hero/act/prop-${q[0]}.webp" x="${p.x}" y="${p.y}" width="${q[3] * ACT_S}" height="${q[4] * ACT_S}"/>`; };
const ACT_SHADE = { cooking: 122, net: 148, pole: 138, harpoon: 146, fletching: 170, faith: 142, jewel: 129, crafting: 144, pick: 160, smithing: 122 };
const actShade = (K, a) => `<ellipse cx="${ACT_SHADE[K] || ACTS[K].x(a) + 132}" cy="${K === 'net' ? 199 : 204}" rx="${K === 'fletching' ? 42 : 32}" ry="5" fill="#000" opacity=".2"/>`;
const actPic = (K, A, u, x, cls = 'actf', n = A.n || 12, s = actS(K)) => u ? `<svg x="${x + A.x * s}" y="${203 - (620 - A.y) * s}" width="${A.w * s}" height="${A.h * s}" viewBox="0 0 ${A.w} ${A.h}" overflow="hidden"><image class="${cls}" data-w="${A.w}" x="0" width="${A.w * n}" height="${A.h}" preserveAspectRatio="none" href="${u}"/></svg>` : '';
const actBusy = new Set(), actRest = ms => new Promise(ok => setTimeout(ok, ms));
const actDrop = k => { const p = actPics.get(k); if (p?.url) { actPics.delete(k); p.url.forEach(u => u && URL.revokeObjectURL(u)); } };
const actLast = {};   // what each skill showed last
/* the hero of a skill, for the scene. Drawn as soon as it's ready (it's usually ready already) */
function heroAct(sk, a) {
  const K = actKey(sk, a), look = cleanLook(S.look), ld = loadout(sk), P = actPlan(K, look, ld), p = actPics.get(P.key), x = ACTS[K].x(a);
  if (!p?.url && !actBusy.has(P.key)) {
    actBusy.add(P.key); const show = () => { if (vs === sk && $('hero').querySelector(`[data-wait="${CSS.escape(P.key)}"]`)) rScene(); };
    (async () => {
      if (!actPics.get(actLast[sk]?.P.key)?.url) { await (await actMake(K, look, ld, 1)).ready; show(); await actRest(40); }   // the still first
      await (await actMake(K, look, ld)).ready; actBusy.delete(P.key); show(); actDrop(P.key + '|1');
    })().catch(() => setTimeout(() => { actBusy.delete(P.key); show(); }, 2500));
  }
  /* new gear or a new look: the old picture stays up until the new one is ready. The first time, it's the hero standing still */
  const L = actLast[sk], old = !p?.url && L && actPics.get(L.P.key)?.url, still = !p?.url && !old && actPics.get(P.key + '|1')?.url, [b, f] = p?.url || old || still || [], Q = old ? L.P : P, X = old ? L.x : x, n = still ? 1 : Q.A.n || 12, c = still ? 'acts' : 'actf'; if (p?.url) actLast[sk] = { P, x };
  return `<g ${b && !still ? `data-act="${Q.key}"` : ''} ${p?.url ? '' : `data-wait="${P.key}"`}>${actShade(K, a)}${b ? actPic(K, Q.A, b, X, c, n) + (K === 'jewel' ? actProp(K) : '') : ''}<g id="actItem"></g>${b ? actPic(K, Q.A, f, X, Q.war ? c + ' actgl' : c, n) : ''}<g id="actTop"></g></g>`;
}
/* the hero standing still, for the gear pop-up. They stand in the middle of the box */
const ACT_MID = { logging: 160, mining: 142, smithing: 118, cooking: 134, net: 146, pole: 137, harpoon: 144, fletching: 178, faith: 146, jewel: 134, crafting: 148, pick: 162 };
function heroActStill(sk, who = null) {   // who: another player's { gear, look }, or yours when it's left out
  if (!who && typeof storyStill === 'function' && storyStill(sk)) return storyStill(sk);   // the storybook look (js/ui.js)
  let ld = who?.gear || loadout(sk); const a = !who && sk === vs ? shown() : null, K = actKey(sk, a || (sk === 'fishing' ? { tool: ld.mainHand } : null), ld), one = K.startsWith('war') && !!WAR[K.slice(3)]?.shot && WAR[K.slice(3)].p !== 'x' ? 1 : 0; if (one) ld = { ...ld, noArrow: 1 };   // 0.1.118b: bows without an arrow here (it reached into the gear beside it)
  const look = who?.look || cleanLook(S.look), P = actPlan(K, look, ld), p = actPics.get(P.key + (one ? '|1' : '')), mid = ACTS[K].x(a) - ACTS[K].x(null) + ACT_MID[K];
  if (!p?.url) actMake(K, look, ld, one || undefined).then(q => q.ready).then(() => { const el = document.querySelector(`.eqhero[data-wait="${CSS.escape(P.key)}"]`); if (el) el.outerHTML = heroActStill(sk, who); }).catch(() => {});
  const [b, f] = p?.url || [], x = ACTS[K].x(a);
  return `<svg class="eqhero" ${b ? '' : `data-wait="${P.key}" `}viewBox="${K === 'net' || K === 'cooking' ? `${mid - 50} 62 120 150` : `${mid - 56} 66 112 144`}" aria-hidden="true">${b ? actPic(K, P.A, b, x, 'acts', one || undefined) + actPic(K, P.A, f, x, 'acts', one || undefined) : ''}</svg>`;
}
/* before you open a skill, or when the look or the gear changes */
const actWarm = sk => { const a = sk === vs ? shown() : null, K = actKey(sk, a); if (!K) return; const look = cleanLook(S.look), ld = loadout(sk), full = () => actMake(K, look, ld).then(p => p.ready);
  (sk === vs ? actMake(K, look, ld, 1).then(p => p.ready).then(() => actRest(60)).then(full) : full()).catch(() => {}); };   // the skill you're opening: the still first (heroAct)

/* ---------- playing it ---------- */
let actWon = { at: -1e9, ok: false, id: '' };   // how the last try went (impact() in game.js)
const actStarts = {};   // for a loop length: when each frame starts
function actTimes(K, L) {
  const C = ACTS[K], nat = C.ms.reduce((t, v) => t + v, 0), key = K + Math.round(L), c = actStarts[key]; if (c) return c;
  const ms = C.ms.slice(), r = C.rest || 0, over = L - nat; if (over > 0) ms[r] += over;
  const k = over < 0 ? L / nat : 1, st = []; let t = 0; for (const v of ms) { st.push(t); t += v * k; }
  const hitF = C.ms.reduce((o, v, i) => (o.t + v > C.hit && o.i < 0 ? o.i = i : o.i < 0 ? o.t += v : 0, o), { t: 0, i: -1 });   // which frame the hit is in, and how far into it
  return (actStarts[key] = { st, L: t, hit: st[hitF.i] + (C.hit - hitF.t) * k, k });
}
/* where in the loop we are: { f: frame, u: how far through it (0 to 1), t: ms, dt: ms since the last hit, last: this loop ends the try } */
function actNow(K, now) {
  if (!S.on || !watching()) return null;
  const T = swingT() * 1000, C = ACTS[K], war = K.startsWith('war'); let L, land, n = 1;
  if (C.every === 'swing') { L = T; land = start + (Math.floor((now - start) / T - IMPACT) + 1 + IMPACT) * T; }
  else {
    const sw = swingsFor(action()), all = sw * T, nat = C.ms.reduce((t, v) => t + v, 0); n = C.once ? 1 : Math.max(1, Math.round(all / nat)); L = all / n;
    land = start + (done + (sw - hits) - 1 + IMPACT) * T; while (land - L > now) land -= L;   // the next hit
  }
  const q = actTimes(K, L); let t = (((q.hit - (land - now)) % q.L) + q.L) % q.L;
  if (war) { if (downAt) { t = q.hit + now - downAt; if (t >= q.L) t = 0; } else if (now < start || land - start < T && land - now > q.hit) t = 0; }   // the monster is down: he finishes his swing and waits; the first swing starts from standing
   let f = q.st.length - 1; while (f && q.st[f] > t) f--;
  return { f, u: (t - q.st[f]) / ((q.st[f + 1] ?? q.L) - q.st[f]), t, dt: L - (land - now), L, q, land };
}
let actHitN = 0;
function actFrame(now) {
  const root = $('hero').firstElementChild; if (!root || !root.dataset?.act) return;
  const sk = vs, a = shown(), K0 = actKey(sk, a), K = typeof storyAct === 'function' ? storyAct(K0) : K0, s = sk === S.act.skill ? actNow(K, K0.startsWith('war') ? blowClock(now) : now) : null; let f = s ? s.f : 0;
  if (K === 'pick' && s && caughtAt) f = pickCaught(now, f);
  if (K === 'stpocket' && s && caughtAt) f = pocketCaught(now, f);
  root.querySelectorAll('.actf').forEach(el => { if (el.dataset.f != f) { el.dataset.f = f; el.setAttribute('x', -el.dataset.w * f); } });
  /* the hits of a try's own loops: chips and sound when the tool lands, not once a swing */
  if (s && ACTS[K].every === 'try') { const h = Math.round(s.land - s.L); if (actHitN && h - actHitN > s.L * .5 && s.dt < 200) actHit(K); actHitN = h; }
  const g = $('actItem'), top = $('actTop'); if (g) K.startsWith('war') ? warFx(g, top, s, K, now) : ACT_ITEM[K]?.(g, top, s, f, a, now);
}
const actLive = (sk, a) => { const K = actKey(sk, a); return typeof storyAct === 'function' ? storyAct(K) : K; };   // the one that's playing: the storybook look has its own
function actHit(K) { if (K === 'stjewel') { if (S.set.fx) bits(action().look?.whittle || '#e6f0f2', 4, -4, 20, actSpot(vs, action()) || undefined); sfx('stone'); return; } if (K === 'stcarve' || K === 'stfiber') { chips('shave'); sfx(K === 'stcarve' ? 'shave' : 'stitch'); return; } if (K === 'sttan' || K === 'stsew') { chips('stitch'); sfx(K === 'sttan' ? 'shave' : 'stitch'); return; } if (K === 'stfurnace') { chips('sparks'); sfx('forge'); return; } if (K === 'stcook') { bits('#fff3dc', 4, -16, 16, actSpot(vs, action()) || undefined); sfx('ember'); return; } if (K === 'pick' || K === 'faith' || K === 'net' || K === 'pole' || K === 'harpoon' || K.startsWith('st')) return; const fx = SKILL[vs].fx; chips(fx); sfx(fx); }
/* caught: he snatches his hand back and straightens up */
const PICK_BAD = [[6, 310], [5, 380], [4, 450], [3, 520], [2, 600], [1, 690]];
const HARP_BIG = { raw_tuna: 38, raw_swordfish: 50, raw_marlin: 54, raw_shark: 56 };   // big fish look big on the spear (0.1.117)
function pickCaught(now, f) { const t = now - caughtAt; if (t < 0) return f; for (const [q, end] of PICK_BAD) if (t < end) return q; return f >= 8 || f === 0 ? 0 : f; }

/* ---------- what's in the hero's hands ---------- */
const actPutIn = (g, key, html) => { if (g.dataset.k !== key) { g.dataset.k = key; g.innerHTML = key && html ? wholePic(html) : ''; } };   // no key: empty (0.1.119s: the food was drawn twice)
const actItemPic = id => stImg(id, ITEMS[id]?.look?.iconImg || ITEMS[id]?.look?.img || '');
const actPicAt = (src, s) => src ? `<image href="${src}" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid meet"/>` : '';
const actMove = (g, x, y, rot = 0, s = 1, o = 1) => { g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rot.toFixed(1)}) scale(${s})`); g.setAttribute('opacity', o); };
const actRaw = a => a?.inputs ? Object.keys(a.inputs)[0] : null;
const actLerp = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
const actOut = now => now < panUntil ? panOut : null;
const ACT_ITEM = {
  cooking(g, top, s, f, a, now) {
    const id = s ? actOut(now) || actRaw(a) : null, D = ACT_AT.cooking, fly = f === 6 || f === 7, src = id ? actItemPic(id) : '';
    actPutIn(g, src && !fly ? src : '', actPicAt(src, 21)); actPutIn(top, src && fly ? src : '', actPicAt(src, 21)); if (!src) return;
    if (!fly) { const p = actPt('cooking', D.at[f]); actMove(g, p.x, p.y - 2.7, D.tilt[f]); }
    else { const u = Math.min(1, (s.t - s.q.st[6]) / (s.q.st[8] - s.q.st[6])), p = actPt('cooking', actLerp(D.at[6], D.at[8], u)); actMove(top, p.x, p.y - 2.7 - 4 * u * (1 - u) * 32, 360 * u + D.tilt[6] * (1 - u)); }
  },
  /* Fletching: a piece of the log you're using, or the arrows, feathers or string you're working on */
  fletching(g, top, s, f, a) {
    const ids = a?.inputs ? Object.keys(a.inputs) : [], log = ids.find(i => i.startsWith('log_')), id = log || ids[0], p = actPt('fletching', log ? [431, 377] : [449, 425]);
    if (!s || !id) return actPutIn(g, '', '');
    actPutIn(g, id, log ? `<image href="${actWood(ITEMS[log].look.bark)}" width="${36 * ACT_S}" height="${110 * ACT_S}"/>` : actPicAt(actItemPic(id), 23)); actMove(g, p.x, p.y, log ? 0 : -8);
  },
  jewel(g, top, s, f, a) {
    const id = s && a?.inputs ? Object.keys(a.inputs).find(i => i.startsWith('gem_')) : null, p = actPt('jewel', [521, 489]);
    actPutIn(g, id || '', id ? `<svg x="-7.500" y="-13" width="15" height="15" viewBox="0 0 40 40" overflow="visible">${itemIcon(id).includes('<img') ? `<image href="${actItemPic(id)}" width="40" height="40"/>` : itemIcon(id).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>` : ''); actMove(g, p.x, p.y);
  },
  /* Faith: the bone rests in the hands, is let go over the basin, drops in, and the basin glows */
  faith(g, top, s, f, a, now) {
    const id = s ? actRaw(a) : null, src = id ? actItemPic(id) : '', D = ACT_AT.faith, C = ACTS.faith; if (!src) { actPutIn(g, '', ''); actPutIn(top, '', ''); return; }
    const fall = 330, off = s.q.hit - fall, bowl = [BASIN.x + BASIN.w / 2, BASIN.y - BASIN.w / BASIN.r * .83], t = s.t;
    const glow = Math.max(0, 1 - Math.abs(t - s.q.hit - 150) / 480);
    if (t < off) { actPutIn(top, '', ''); actPutIn(g, src, actPicAt(src, 21)); const p = actPt('faith', D.at[Math.min(f, 8)]); actMove(g, p.x + 1, p.y - 5, f > 1 ? D.rot[f] * .5 : 0, 1, Math.min(1, t / 170)); }
    else { actPutIn(g, '', ''); const u = Math.min(1, (t - off) / fall), p0 = actPt('faith', D.at[8]);
      actPutIn(top, src, `<ellipse class="bglow" rx="36" ry="25" fill="url(#actGlow)"/><g>${actPicAt(src, 21)}</g><defs><radialGradient id="actGlow"><stop offset="0" stop-color="#ffe6a0"/><stop offset=".5" stop-color="#ffd678" stop-opacity=".45"/><stop offset="1" stop-color="#ffd678" stop-opacity="0"/></radialGradient></defs>`);
      top.removeAttribute('transform'); top.setAttribute('opacity', 1); const [e, b] = top.children; e.setAttribute('cx', bowl[0]); e.setAttribute('cy', bowl[1]); e.setAttribute('opacity', glow.toFixed(2));
      const x = p0.x + 1 + (bowl[0] - p0.x - 1) * u, y = p0.y - 5 + (bowl[1] - p0.y + 5) * u - 4 * u * (1 - u) * 10; actMove(b, x, y, 70 * u, 1 - .2 * u, u < .8 ? 1 : Math.max(0, 1 - (u - .8) * 5)); }
  },
  /* Pickpocketing: what he took, in his hand on the way to his pocket */
  pick(g, top, s, f, a, now) {
    const got = s && !caughtAt && actWon.ok && now - actWon.at < 700 && f >= 8 && f <= 10, id = got ? actWon.id : '', p = got ? actPt('pick', ACT_AT.pick.at[f]) : 0;
    actPutIn(g, id, id ? actPicAt(actItemPic(id) || (id === 'coin' ? 'art/icons/gold.webp' : ''), 15) : ''); if (got) actMove(g, p.x + 1, p.y - 3);
  },
  pole(g, top, s, f, a, now) {
    const D = actAt('pole'), tip = i => { const p = actPt('pole', D.tip[i]); return [p.x, p.y]; }, W = [243.600, 201.300], t = tip(f); let b, sag = 0, bob = true, rot = 0, sink = 0, fish = '', y = 0;
    if (!s || f <= 4) { const th = [.12, -.2, -.45, -.5, .45][f] || .1; b = [t[0] + 23 * Math.sin(th), t[1] + 23 * Math.cos(th)]; rot = th * -57; y = 5.500; }
    else if (f <= 6) { const u = (s.t - s.q.st[5]) / (s.q.st[7] - s.q.st[5]), p = tip(4); b = actLerp([p[0] + 7, p[1] + 22], W, u); b[1] -= 112 * u * (1 - u); sag = 2.500; rot = -50 * (1 - u); }
    else if (f <= 11) { const w = (s.t - s.q.st[7]) / 1000, left = (s.q.st[12] - s.t) / 1000, nib = Math.max(0, 1 - Math.abs(left - .46) / .1); b = [W[0], W[1] + Math.sin(w * 4.400) * .65 + nib * 2]; sag = 6.500; sink = .25 + .35 * nib; if (w < .8) actRing(top, W, w / .8); }
    else { const won = actWon.ok && now - actWon.at < 1500, u = Math.min(1, (s.t - s.q.st[12]) / (s.q.st[15] - s.q.st[12])), z = u * u * (3 - 2 * u); bob = !won;
      b = actLerp(W, [t[0] + 5 + 4 * Math.sin(now / 150) * u, t[1] + (won ? 34 : 24)], z); b[1] -= 60 * z * (1 - z); if (won) fish = actItemPic(actWon.id); y = bob ? 5.500 : 0; }
    const on = f > 4 && f < 12 && s, mx = (t[0] + b[0]) / 2, my = (t[1] + b[1]) / 2 + sag * 2;
    actPutIn(g, 'line', '<path fill="none" stroke="#28343f" stroke-opacity=".45" stroke-width="1.3"/><path fill="none" stroke="#f8fafc" stroke-width=".7"/><g><path d="M0 -8.500V-4" stroke="#f0e8d6" stroke-width="1.200"/><circle r="3.400" fill="#d6362a" stroke="#421614" stroke-width=".7"/><path d="M-3.300 .8A3.400 3.400 0 0 0 3.300 .8Z" fill="#f8f2e6" stroke="#421614" stroke-width=".5"/></g><g></g>');
    g.removeAttribute('transform'); const [l1, l2, bb, fi] = g.children, d = `M${t[0].toFixed(1)} ${t[1].toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${b[0].toFixed(1)} ${(b[1] - (bob && on ? 7 : 0)).toFixed(1)}`; l1.setAttribute('d', d); l2.setAttribute('d', d);
    bb.style.display = bob ? '' : 'none'; actMove(bb, b[0], b[1] + y + sink * 4, rot);
    actPutIn(fi, fish, actPicAt(fish, 27)); if (fish) { const q = Math.hypot(b[0] - t[0], b[1] - t[1]) || 1; actMove(fi, b[0] + (b[0] - t[0]) / q * 9, b[1] + (b[1] - t[1]) / q * 9, -60 - 18 * Math.sin(now / 45)); }
  },
  net(g, top, s, f, a, now) {
    const won = s && actWon.ok && now - actWon.at < 900 && f >= 7, src = won ? actItemPic(actWon.id) : ''; actPutIn(g, src, actPicAt(src, 28));
    if (won) { const p = actPt('net', actAt('net').at[f]); actMove(g, p.x, p.y, 14 * Math.sin(now / 45)); }
    if (s && f >= 2 && f <= 5) { const p = actPt('net', [actAt('net').at[f][0], 603]); actRing(top, [p.x, p.y], (Math.max(0, s.t - s.q.st[2]) / 700) % 1, 1.200); } else if (!won) actPutIn(top, '', '');
  },
  harpoon(g, top, s, f, a, now) {
    const won = s && actWon.ok && now - actWon.at < 900 && f >= 8, src = won ? actItemPic(actWon.id) : ''; actPutIn(g, src, actPicAt(src, HARP_BIG[actWon.id] || 36));
    if (won) { const D = actAt('harpoon'), p = actPt('harpoon', D.at[f]), r = D.rot[f] * Math.PI / 180; actMove(g, p.x - Math.cos(r) * 6, p.y - Math.sin(r) * 6, D.rot[f] + 75 + 10 * Math.sin(now / 40)); }
    if (s && f >= 6 && f <= 8) { const p = actPt('harpoon', actAt('harpoon').at[7]); actRing(top, [p.x, p.y - 3], Math.min(1, (s.t - s.q.st[6]) / 420), .9); } else actPutIn(top, '', '');
  },
};
/* rings on the water */
function actRing(top, [x, y], t, big = 1) { actPutIn(top, 'ring', '<ellipse fill="none" stroke="#e1f5ff" stroke-width="1"/>'); const e = top.firstElementChild, r = (4 + 18 * t) * big; top.removeAttribute('transform'); e.setAttribute('cx', x); e.setAttribute('cy', y + 2); e.setAttribute('rx', r); e.setAttribute('ry', r * .3); e.setAttribute('opacity', (1 - t).toFixed(2)); }
/* the piece of wood in the colour of the log it comes from */
const actWoods = {};
function actWood(bark) {
  if (actWoods[bark]) return actWoods[bark]; const src = 'art/hero/act/prop-wood.webp';
  if (!actWoods['?' + bark]) { actWoods['?' + bark] = 1; LK.load(src).then(async im => {
    const c = LK.canvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data, b = [1, 3, 5].map(i => parseInt(bark.substr(i, 2), 16)), k = b.map(v => v / 118);
    for (let i = 0; i < p.length; i += 4) { const y = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11, o = Math.min(1, .5 + y / 500); for (let q = 0; q < 3; q++) p[i + q] = p[i + q] * (1 - .55 * o) + Math.min(255, y * k[q] * 1.150) * .55 * o; }
    x.putImageData(d, 0, 0); actWoods[bark] = await actUrl(c); document.querySelectorAll('#actItem').forEach(g => { g.dataset.k = '?'; }); }).catch(() => { delete actWoods['?' + bark]; }); }
  return src;
}
