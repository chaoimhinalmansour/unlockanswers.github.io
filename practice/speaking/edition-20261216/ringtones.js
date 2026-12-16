"use strict";

const ringtoneOptions = {
  harbor: { name: "海湾双铃", description: "柔和的双音，音尾短，适合 Mia 的来电。" },
  classic: { name: "经典双响", description: "两组短促的颤音，最接近电话铃的节奏。" },
  glass: { name: "玻璃轻铃", description: "清透的高音，第二声轻轻落下。" },
  wood: { name: "木音轻叩", description: "圆润、干净的木质敲击声。" },
  studio: { name: "录音室提示", description: "克制的电子双音，清晰而轻巧。" }
};
const callRingtoneId = "harbor";
const ringtonePath = id => "speaking/edition-20261216/ringtone-" + id + ".wav";
