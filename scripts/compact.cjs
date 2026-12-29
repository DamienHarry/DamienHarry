"use strict";
// High-contrast versions for the two-column profile grid on small screens.
const cards={
  rowtrail:`<rect width="312" height="114" fill="#103e35"/>
  <g font-family="ui-monospace,Consolas,monospace" font-size="24" fill="#a9dbca">
    <text x="18" y="34">RB-408</text>
    <text x="292" y="34" text-anchor="end">price</text>
    <text x="24" y="88" font-size="40" fill="#fff6dc">189</text>
    <text x="242" y="88" font-size="40" font-weight="700" text-anchor="middle" fill="#9bffae">169</text>
  </g>
  <path d="M121 74h49m-16-16 16 16-16 16" fill="none" stroke="#a6dbc1" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
  "har-silhouette":`<rect width="312" height="114" fill="#152643"/>
  <rect x="135" y="47" width="42" height="58" fill="#f2c26e" opacity=".15"/>
  <g stroke-width="10" stroke-linecap="round">
    <path d="M18 53h64M38 75h57M77 97h48" stroke="#7cdddb"/>
    <path d="M187 53h75M222 75h71M234 97h40" stroke="#a9a1ff"/>
  </g>
  <path stroke="#edc46f" d="M135 43v62m42-62v62" stroke-width="3" stroke-dasharray="5 5"/>
  <text x="156" y="34" font-family="ui-monospace,Consolas,monospace" font-size="33" font-weight="700" text-anchor="middle" fill="#ffd782">280 ms</text>`,
  maskpair:`<rect width="312" height="114" fill="#252738"/>
  <g fill="#fff5ec">
    <rect x="12" y="10" width="137" height="94" rx="9"/>
    <rect x="163" y="10" width="137" height="94" rx="9"/>
  </g>
  <path stroke="#252738" stroke-width="15" d="M34 33h93m58 0h93"/>
  <g font-family="ui-monospace,Consolas,monospace" font-size="40" font-weight="700" text-anchor="middle" fill="#aa390c">
    <text x="80" y="87">$48</text><text x="231" y="87">$54</text>
  </g>`,
  "suite-delta":`<rect width="312" height="114" fill="#211e43"/>
  <g stroke-width="25">
    <path stroke="#a298ff" d="M18 36h136M18 78h136"/>
    <path stroke="#ff9063" d="M154 36h39"/>
    <path stroke="#62d8aa" d="M154 78h68"/>
  </g>
  <g font-family="ui-monospace,Consolas,monospace" font-size="34" fill="#fff" font-weight="700">
    <text x="244" y="47">18</text><text x="244" y="90">21</text>
  </g>`
};
module.exports=cards;
