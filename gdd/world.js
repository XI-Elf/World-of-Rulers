// Общая модель мира World of Rulers: сетка гексов, биомы, климат, регионы, описание клетки, отрисовка рельефа.
// Используется картой (map.html) и страницей клетки (hex.html).
(function () {
const RLE = `237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
188D5S44D
185D9S43D
184D12S41D
84D2S97D13S41D
82D11S89D5S3P3M4S40D
81D13S87D4SM3P4M4S40D
81D14S39D4S14D5S24D4S5P3MF4S39D
58D6S15D6S2PY2P4S38D6S11D8S23D4S2Y4P3MF4S39D
58D7S13D7S4Y2P4S37D8S9D9S12D14S3Y4P4M4S38D
57D8S12D6S6YP4S37D9S8D10S11D14S4Y4P4M4S38D
57D9S10D5SH6Y6S38D10S6D4S3F4S10D15S5Y5P2M3S38D
57D10S8D4SH7Y6S38D4SM2F4S5D4S4F4S9D4S4Y8SH4Y6P4S38D
45D9S3D22S8Y5S40D3S2M2F4S4D4S5F4S7D5S5Y11S7P4S38D
42D12S2D22S8YH3S42D3S2M2F4S4D3S6F4S6D6S5Y12S5P4S39D
40D14S2D21SH9Y3S42D4S2M2F4S3D4S6F4S4D8SP6YH17S39D
38D9S3P4SD9S3YH7SP10Y4S42D4S2M2F4S3D4S5F18SP9Y13S40D
38D8S5P3S2D3SPYPH6Y5S12YH3S43D4SM3F3S4D20S2M2P3S2P8Y11S41D
36D5S9P4SD3SM11YHSH13Y3S44D5S2F4S4D19S3M2P2S4P6Y8S45D
36D5S9P9S27Y4S44D10S5D18S7M6P5Y7S45D
34D5S10P9S26YP4S45D9S7D12S2F3S7M6P5Y7S45D
33D6S11P8SH18Y2H5YM4S47D7S10D9S3F3S8M6P4Y7S44D
32D5S13P7SM17Y3HP3YP5S49D5S11D8S5FS9M7P6Y4S44D
32D4S16P4SH11Y11H4P4S58D15S10F8M8P4Y3S44D
30D5S17P2MS9Y3P11H4P4S57D16S13F4M7S6P4S44D
30D4S4M17P5Y7P11H4P4S57D13S18F2M9SHPM5S44D
29D4S7M15P3Y8P11H4P4S57D13S20FM16S45D
27D6S9M24P11HP3M4S57D6S2F5SM21F14S6D10S30D
26D6S10M23P12H3M4S58D5S3F5S23F12S5D14S28D
26D6S11M22P12H3M4S59D4S2M2F4S24F11S5D16S26D
25D5S13M22P11H4M3S59D4S6MS26F13S2D6S2P10S25D
26D4S15M20P11H4M4S59D4S5M27F20S9P6S23D
25D5S15M19P11H4M4S59D4SP5M27F19S11P6S22D
26D5S16M18P10H4M5S58D4S3P4M28F17S11PM7S20D
25D6S18M15P11H4M5S55D6S4P4M22F2S4F8S3F5S12P9S19D
25D8S5P13M11P3M10H2P3M5S54D6S5P4M22FS5F6S5F5M15P6S18D
23D9S7P14M7P5M4HM10PM4S53D6S6P4M29F4S5F6M16P4S19D
23D10S7P26M2HM13P5S51D5SMY5P4M39F5M9P4Y4P4S18D
22D10S8P25M2HM14P5S51D4S3Y5P4M38F6M8P6Y3P3S19D
22D4S3P4S8P24M2HM16P4S51D4S3Y5P4M38F5M8P7YPM4S18D
21D4S4P3S8PF24MHF17P4S51D3SM3Y5P3M38F6M8P7YM4S19D
22D3S6PH9P27M17P4S50D4S4Y4P4M38F6M8P6YP4S19D
21D4S4PS2M9P26M17PM4S48D5S4Y5P4M37F7M8P5Y2P3S20D
22D11S10P8M8P9M16P2M5S45D6S5Y5P4M36F8M14P4S19D
22D11S10P4M14P6M16P4M8S36D10S5Y6P4M35F9M12P5S20D
23D10S31P2M16P5MF9S32D10S2H6Y5P6M30F14M6PM8S20D
23D10S48P5M2F10S29D10SM8Y6P7M27F16M4P9S22D
29D4SM45P6M4F15S21D8S3P11Y6P7M26F18MPM8S23D
29D4S44P7M5F2MS2FM9S19D9S3P11Y7P7M25F8M3F8M6S27D
30D3S34P17M12FM9S17D7S5P10Y8P9M23F8M6F5M5S28D
29D3S34P16M19F5S12D9SH8P8Y9P9M23F7M8F2M5S17D5S8D
29D4S17P2Y14P16M21F6S7D10S2Y10PM3Y12P8M3F2H19F6M9F6S17D7S6D
29D4S12P7Y13P15M12FGM9F22SP2Y10PM14P8M3FM3H20F3M8F6S18D9S5D
30D4S9P10Y12P15M12F4H9F21S2Y25P8M4FM4H29F6S16D12S4D
30D4S7P11Y11P15M14F3H9F3M10SH9Y25P8M5F5H27F6S16D7S2YP4S4D
31D4S6P11Y11P15M24F5MF3P2MSHPS10Y25P9M4F6H26F5S16D9SY2P3S4D
31D4S4P13Y10P14M23F8M6PH2PS9Y24P10MF2GF7H25F4S16D11S2P4S4D
4S28D4S3P13Y10P13M20F10M15PY2HY23P11M13H25F4S15D6S3P9S4D
4S28D4S2P13Y10P12M17F12M17P5H2P2H13P16M10H28F4S14D6S5P8S5D
6S27D4SP14Y9P12M14F11M19P3H3G6H10PF15M12H4F6M18F5S13D5S3M4P7S5D
6S27D5S13Y9P12M12F11M18P6H2P2G6H9P13M16H2F10M15F5S13D5S4M4P5S7D
6S28D6S11Y10P12M9F10M20P3H3GH3N3G5H8P13M16H2F11M14F4S14D4S7M3P4S7D
M5S29D5S11Y11P11M7F9M22P3H4G4N3G5H7P7MG21H2F12M13F4S14D4S2F6M3P4S7D
6S31D4S11Y13P9M5F8MF24P3H3G5N3G5H7P6M11H5G6H2F5M4P7M8FM4S14D4S3F6M3P3S7D
5S32D4S11Y14P20M26P3H2G5N6G3H6P7M10H6G5H2F5M6P7M4F4M3S14D4S5F4MSMP4S7D
4S34D4S11Y15P17M28P3H2G5N6G4H4PH6M9H8G4H3F4M9P12M4S13D4SM5F3M7S7D
37D4S12Y16P15M28PM3H2G5N6G4H3P4H3M9H8G5H2F4M10P12M5S11D4S2M4F2M8S8D
37D4S14Y15P13M28P3M3H2G4NP6G21H9G6H2F3M10PSM2P9M5S10D4S4M3F9S8D
4S32D4S16Y15P11M12P2Y12P6M3H2GP3N7G19H10G6HMF4M9P3S6P6M4S10D3S6M8S11D
5S32D3S20Y12P10M10P5Y10P8M3H2GH2N8G17H12G6H2F4M8P4S12P4S9D4S5M8S11D
5S31D3SH23Y9P8M10P7Y9P8M4H13G5H3G7H14G7H4M9P3S13P4S8D4SP5M8S11D
7S29D4S24Y10P6M9P8Y8P7M3F4H20G6H15G9H3M25P6S5D4S3P3M9S10D
2F5S28D4S25Y11P3M10P8Y8P6M4F8H17G4H5G3N8G10H3M25PM13S4P3M2S3M4S10D
3FM4S26D4SM25Y25P8Y7P5M6F9H24G3N6G13H3M26P12S7P5M5S9D
3FM3S26D4SH15Y35P8Y7P5M6FM9H24G2N6G14H3M27P10S9P4M4S10D
4F4S25D4S13Y39P8Y7P5M6FG10H30G14HF3M28PM2S17P2M4S9D
2FM4S25D4S12Y42P6Y8P4M8F10H10GPNPH16G14HFM3H48PM4S9D
F7S24D4S11Y44P5Y8P5M8F10H7GP6NP15G19HM47P4S9D
8S23D4S10Y47P4Y8P5M8F2M8H6GH8NP17G16H4M11P7M26P4S9D
18S13D4S9Y8P10M32P2Y9P6M7F4M5H7G10N19G13H25M12P7Y5P3S9D
18S11D5S8Y8P15M29P2Y9P6M6F6M4H6GH10NH19G12H26MF9P8Y4P4S9D
20S9D4SH8Y6P8M2F9M28P2Y9P8M3F8M3H6G13NP17G12H28M8P9Y2PM3S9D
D6S2MS2M8S8D4S8Y7P8M5F8M26P3Y9P19M3H5G14NP17G13HM6F20M7P10Y2P4S9D
2D5S3M5PYP4S7D4S8Y7P7M9F6M26P4Y8P19M4H3GH14NP18G11H11F18M6P10Y2P7S5D
5S2F2M5P3Y5S4D5S8Y7P7M10F5M26P5Y8P20M4H2G15NP18G6HFG2H12F18M6P10Y2P8S4D
5S2F2M4P4YP13S8Y7P7M11F5M7P4Y14P6Y7P22M3HGP16NH17G5H17F18M7P9YPM8S3D
5SF2M4P5YH11SP8Y7P8M11F4M6P7Y13P6Y7P17M2H3M2HGP18NH16G4H18F18M8P8YP9S3D
F4SF2M4P8YH7S11Y7P10M8F4M6P8Y12P7Y7P16M3H2M2H2G19NP15G4H8F2H8F6M6P8M13P2YPSH3P3S3D
5F2M3P13YH2S12Y8P11M5F5M6P9Y11P8Y6P16M7H2GP19N16G3H8F3H7F5M9P8M13P3Y4P3S3D
5F2M3P29Y8P10MHPH8M4P11Y10P9Y6P16M6H3G20N15G3H9F2H7F5M10P9MF11P6YP3S2D
4F2M3P29Y10P9MPH8M4P12Y9P9Y7P15M6H3G21N14G3H18F5M11P12M8P7Y4S2D
4F2M3P30Y14P14M5P12Y8P10Y6P14M7H3G22NH12G3H18F5M12P14M6P6YP3S2D
4FM3P31Y16P11M5P13Y7P11Y6P12M8H3G24N10G4H18F5M9P2M10S6M6P6Y3S3D
S3F2M2PY2S28Y19P8M5P14Y6P11Y7P11M8H3G25N9G4H18F5M6P18S4MF4P6YM3S2D
3F2M3P3S28Y19P7M6P14Y5P12Y7P10M9H2G25N9G4H17F6M5P20S5M4P6Y5SD
3F2M4P2S29Y19P6M7P14Y4P13Y7P10M8H2GP15N2H2GHP2N10G5H13F9MP16S3D6SF4MS3P5Y6S
3F2M2SP31Y20P6M6P32Y9P8M7H3G14NP17G6H12F10M9S14D4SF3M2S3P5YP4SD
3F3M2S32Y20P5M7P32Y11P5M7H3GH10N2P19G7H11F9MP8S16D5S2M2S3P7Y4S
SF3M3S32Y19P5M8P32Y12P4M5H5GH8NH11G18H10F7M3P5S20D8S4P5YP4SD
S4MP2SM32Y17P7M8P32Y15P5H7GP5NH5G3H3G20HM8F6M4P4S22D7S5P4Y5SD
5M2SMP32Y16P8M9P31Y14P4H10GP2NPH3G30H8F4M5P4S24D6SPMS2P3Y5S2D
6M2SM3P30Y13P10M11P31Y13P3H2GH3N6GP2H3G31H7F4M5P4S27D9S2P4S3D
5MP5S9P22Y11P12M13P32Y9P3H2GH4N11G7HM6F11HM2F3H8F3M5P4S28D14S4D
6MP5S10P21Y9P13M15P32Y7P3H2G6N10G7H14F2HM15F3M5P4S29D13S4D
3S4M3PM11P20Y9P14M16P31Y6P3H3G5NH9G5H2PM32F3M4P4S35D6S6D
4S8M11P20Y9P13M17P15Y2P14Y4P3H5G5N8G5H7M29F3M3P5S47D
4S11M8P20Y8P13M17P13Y7P11Y4P3H6G5N7G4H2P8M27F4M2P5S48D
5S11M7P21Y8P11M19P12Y9P9Y4P3H6G7NP5G3H3P14M21F4M5S22D4S23D
D4S11M7P21Y8P10M19P12Y11P6Y5P3H4GHP8NP4G3H3P18M17F4M5S21D6S23D
2D4S10M7P22Y9P6M21P12Y22P4H3GH10NP3G4H23M14F3M5S22D7S22D
2D4S10M7P22Y35P12Y21P6H2GH11N4G3H25M12F3M5S22D8S22D
3D4S10M6P22Y34P13Y21P6H2GP12N3G4H6M10P11M9F3M4S23D9S21D
3D4S9M7P22Y32P14Y21P6H2G13N4G3H6M13PF20M3S18D14S22D
4D6S6M8P22Y30P15Y20P6H3G14N3G3H7M15P18M4S16D15S22D
4D6S5M9P23Y26P17Y20P5H3GP14N4G3HF5M17P17M4S14D16S23D
6D5S4M12P2Y6P13Y24P18Y9P11M4H3GH15NH3G4HF4M24P11M4S11D17S24D
7D4S3M25P11Y20P19Y8PF11M4H3G16NH3G4H2F4M29P6M20SFM5S29D
8D4S2M27P11Y17P20Y8P12M4H3G16NP3G4HMF4M6P6Y18P6M19S3M4S29D
8D4S31P15Y9P21Y7P13M4H3G17N3G4HGF4M5P8Y18P6M16S5M4S30D
9D6S30P17Y4P21Y8P13M4H3GH15NH3G4H2F4M5P12Y14PF9M7S10M4S30D
9D8S28P41Y8P13M4H4G14NH4G5H5M5P13Y14P26M4S31D
11D7S27PM40Y8P3H6MF7H5GP11NH5G5H5M4P17Y11P25M5S31D
12D5S28P40Y6P7H4M9H5GS10NH4G6H4M5P18Y9P26M5S32D
14D4SM27P38Y6P9H3M10H5G10NH3G5H6M5P19Y8P27M5S31D
14D6S6M2P7S11P37Y4P25H4G10N4G5H5M6P20Y7P29M4S26D5S
16D5S6M16S3P36Y3P28H3GH8NH4G5H3M8P21Y6P9M4P9M2F6M4S23D7S
16D4SP5M17S3P35Y10H6G15H4G4NH7G5HF11P21Y6P8M7P7M3F6M4S18D12S
17D4SP3M20SP20YM6H6Y10H11G13H3GP3N8G5H13P21Y5P8M9P5M4F7M3S16D10S2PS
16D5S2M2P20SP19Y9H3Y8H15G12H3GH4N7G5H14P20Y6P6M11P5M3F7MP3S14D9SHP2YPS
17D5SM2P14S3D5SP17Y16H19G11H5G6NH4G6H14P20Y5P6M13P13MP7S10D9S5YS
18D20S4D6S16Y14H21G11H5GP6NP4G5H16P18Y6P5M14P12M2P8S8D4SM2P2S5Y2S
20D13SPH4S5D5S14Y11H11GH2NPH9G12H5G8N3G6H16P17Y7P3M16P11M4P8S7D3S5P5YMS
20D11SP3Y4S6D4S11Y11H7GHNPHGH6N6G15H5G7N3G6H4P6M8P16Y26P11M4P8S6D3SM5P5Y2S
22D9SP4Y6S4D5SH6Y10H9GP13N5G9H3P4H4GH6N3G5H4P10M7P14Y17P4Y6P10M8P4S6D4S8P2Y2S
26D4SP5Y6S4D6SH4Y8H10G15N5G9H4P4H4G6N3G5H4P12M7P12Y16P6Y7P8M9P4S6D3S10P3S
27D4S6YH6S4D6S4Y5H11G16N6G8H5P4H3GP5N3G5H3P15M7P9Y17P7Y8P5M10P4S6D4S9P3S
27D4S7YH5S5D4S5Y5H9GH14NH8G5H7P4H4G5NH2G6H2P8M4F4M8P7Y17P9Y8P2M11P4S7D3S9P4S
28D4SH7YH5S4D4S6Y4H8GP13N11G4H8P3H5GH4N2G6HP7M7F5M30P10Y21P3S7D4S9P3S
28D5S7YH6S3D4S7Y3H7GP13NP10G3H9P3H7GH2N3G6H7M9F4M30P10Y20P4S6D4S10P3S
28D5S8Y7S3D5S6Y3H6G14NP3G3H2G5H4P2S4P3H13G3H8M11F4M30P10Y20P4S6D3S10P3S
27D5S12Y4S3D6S5Y3H5G14NP3G10H4P3S4P3H12G2H9M12F4M30P9Y21P4S5D3SM9P4S
26D5S14Y3S5D6S5Y2H4G10NPH6G8H3M4PS5P7H4G4HP10M13F4M30P8Y22P3S5D4S10P3S
25D4SP14YH3S6D5SH5YH7GP5NH6G6H11M6P7H2G4H13M12F5M31P6Y22P4S4D4S9PM3SD
25D4S16Y4S7D5SM4YH8GH2NH3G10H13M5P10H3M5P2M6S12F4M34P3Y22P4S5D3S9P4SD
25D3SP5Y6H5Y4S8D5S4Y2H13G8H17M4P9H7P10SM11F4M59P3S5D4S9P3S2D
25D4S4Y8H4YH3S9D5SP3YP3H5G10H21M5P7H3PM15S11F4M58P4S4D4S9P4SD
25D4S4P7H5Y4S10D4SM2Y2P3H3G2HM4F27M4P5H4PM16S10F5M57PM4S4D3S10P4SD
26D3SM4PY5H6Y3S11D5SY3P6H7F14M6F7M4P4H4PM6S7D4S10F5M57P6S2D4S10P3SD
26D3SM4PYP2H7Y4S12D4S4P5H7F14M7F7M4P3H4P5S10D5S9F6M16P5M36P10SM9P4SD
27D4S3P12Y3S13D4S5PM2H4F3S7M4S3M9F6M3P3H5P4S12D5S9F7M12P7M24P5Y8P9S9P4SD
27D4S2P12Y4S13D4S5P3M3F4S5M6S3M9F6M3P2H5P4S13D7S7F10M6P10M23P7Y7P8S8PM4S2D
28D5SP10YH4S14D3S5P5MF17SM2FM2S5F6M9P4S14D8S10F21M23P8Y8P7S5M2P5S2D
28D5SM9YH4S14D4S5P6M23S5F6M9P4S15D9S10F18M23P9Y8P6S7M4S4D
30D5SH8Y4S15D4S4PS5M11S3D12S3F6M9P3S18D7S14F14M23P11Y6P6S5M5S4D
31D5SH6Y4S16D4S4P15S6D12S2F6M8P4S19D6S16F11M24P11Y7P5S4M4S6D
32D6S5Y4S17D3S5P11S11D2S2D7SF7M7P4S20D5S20F8M23P12Y7P4S5M3S6D
33D5SH2YM4S17D4S5P10S17D14S7P3S21D4S22F6M24P13Y6P4S4M3S7D
35D11S18D3S6P9S20D13SM4P3S22D3S23F5MF9P2Y13P13Y6P3S3MF3S7D
35D9S19D4S6P8S21D14S3P4S21D4S24F4M8P5Y12P13Y5P4S2MF4S7D
37D7S20D4S5P4S34D12S22D4S6FH17F4M7P6Y13P12Y5P3S3M4S7D
63D6S3P4S37D9S23D4S5FH18F4M7P5Y14P11Y6P3S2M4S8D
64D12S39D6S25D4S25F3M7P4Y16P10Y6P8S8D
65D10S71D4S25F3M8P2Y17P9Y7P7S9D
68D7S20D2S50D4S25F3M28P7Y8P6S9D
69D4S17D8S48D4S26F4M41P5S11D
89D11S20D6S21D4S27F3M40P5S11D
87D13S19D8S20D4S27F3M40P5S11D
81D3S2D6S2H3Y4S18D9S19D5S27F3M41P4S10D
80D10SH6YH3S17D4S2P4S19D5S26F4SM40P4S10D
74D15SH8YH3S16D4S3P3S21D4S24F8S39P3S10D
73D15S10Y4S16D3SY2PM3S21D4S23F9S38P4S10D
73D14SH11Y4S15D4SY2P4S21D4S22F4S2D5S36P4S10D
72D4S2PMH3S16Y4S15D3S2Y2P4S21D3S22F4S3D5S5P5S23PM5S11D
73D3S2P22Y4S14D4S2Y2P3S21D3S22F4S5D4SM3P6S7P2S12P7S11D
72D3SMP22YH3S15D3S3Y2P3S20D4S22F4S5D23SM9P7S13D
73D3SP23Y4S14D4S3YP4S20D4S22F4S5D24S4M4P6S14D
72D5S23Y3S15D3S4YP4S20D3S23F4S6D8S2D15S4MP4S17D
73D4SH22YH3S14D3SP4YP4S19D4S23F3S9D5S6D4S2D14S17D
72D5S23Y3S14D4S6Y3S19D4S23F4S26D13S18D
67D9SH23YH3S14D3S7Y3S18D4S21F6S31D7S19D
65D10S25Y4S13D4S6Y4S18D3S16F11S58D
59D4S2D10S25YH3S14D3SP6Y4S17D7SM11F10S59D
57D16S2P25Y3S15D3SP6Y3S18D8S7F13S60D
57D11S2M5P24YH4S14D5S2H3Y4S17D10S4F15S59D
55D12SF2M4P24Y5S15D13S18D10S2M16S60D
52D8S8F2M5P23Y4S18D11S20D15S4D7S60D
51D8S9F2M5P21Y5S20D8S27D8S6D5S62D
51D6S11F3M4P20Y6S24D3S30D5S74D
50D4S14F3M4P13YH10S138D
50D4S15F2M5P10Y13S138D
50D3S16F2M5P8Y13S140D
50D4S15F3M5P2YM11S146D
50D4S14F3M7P9S150D
51D5S5F4S3F4M5P9S151D
51D30S156D
52D28S157D
54D24S159D
58D3S176D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D
237D`;
const GRID = RLE.trim().split('\n').map(l => l.replace(/(\d+)(\D)/g, (m, n, c) => c.repeat(+n)));
const ROWS = GRID.length, COLS = GRID[0].length, R = 13, W = Math.sqrt(3) * R;
const B = {
  D:{n:'Открытое море',c:'#5f9cb0',land:0},
  S:{n:'Прибрежные воды',c:'#86b9c2',land:0},
  P:{n:'Равнина',c:'#d8d29a',land:1},
  M:{n:'Луга',c:'#b6c486',land:1},
  Y:{n:'Сухая степь',c:'#ddc48e',land:1},
  F:{n:'Лес',c:'#6f8a52',land:1},
  H:{n:'Холмы',c:'#b8a882',land:1},
  G:{n:'Горы',c:'#a49c90',land:1},
  N:{n:'Снежные вершины',c:'#eeebe4',land:1},
};
// Реки: полилинии в пикселях исходной карты автора (1800×1560); мир крупнее в K раз
const K = COLS / 79;
const RIVERS = [
  [[1055,690],[1058,620],[1046,560],[1040,470]],
  [[950,615],[1005,565],[1030,515],[1040,470]],
  [[1125,600],[1115,510],[1085,475],[1040,470]],
  [[1280,660],[1330,625],[1360,612],[1420,628],[1475,630]],
  [[1255,775],[1340,770],[1400,822]],
  [[530,1010],[470,965],[350,955],[322,972]],
  [[890,960],[840,978],[800,985],[790,1050],[778,1075],[760,1140]],
  [[750,1022],[765,1060],[778,1075]],
].map(l => l.map(([x, y]) => [x * K, y * K]));

const center = (q, r) => [W * (q + 0.5 * (r & 1)) + W / 2, 1.5 * R * r + R];
const hash = (q, r, k = 0) => { const x = Math.sin(q * 127.1 + r * 311.7 + k * 74.7) * 43758.5453; return x - Math.floor(x); };
const toCube = (q, r) => { const x = q - (r - (r & 1)) / 2; return [x, r, -x - r]; };
const fromCube = (x, z) => [x + (z - (z & 1)) / 2, z];
const inMap = (q, r) => r >= 0 && r < ROWS && q >= 0 && q < COLS;
const at = (q, r) => inMap(q, r) ? GRID[r][q] : 'D';
const isLand = (q, r) => B[at(q, r)].land === 1;
const DIRS = [[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const SIDE = [0, 5, 4, 3, 2, 1];
const neighbors = (q, r) => { const [x, z] = toCube(q, r); return DIRS.map(([dx, dz]) => fromCube(x + dx, z + dz)); };
const hexDist = (a, b) => { const [ax, az] = toCube(a[0], a[1]), [bx, bz] = toCube(b[0], b[1]); const ay = -ax - az, by = -bx - bz; return Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz)); };
const disk = (q0, r0, n) => { const [x0, z0] = toCube(q0, r0), out = []; for (let dx = -n; dx <= n; dx++) for (let dz = Math.max(-n, -dx - n); dz <= Math.min(n, -dx + n); dz++) out.push(fromCube(x0 + dx, z0 + dz)); return out; };
function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
function shade(hex, f) { return `rgb(${rgb(hex).map(v => Math.min(255, Math.max(0, v * f)) | 0)})`; }
function hexPath(g, cx, cy, rr = R) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); const x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }
function edge(g, cx, cy, s) { const a1 = Math.PI / 180 * (60 * s - 30), a2 = Math.PI / 180 * (60 * s + 30); g.moveTo(cx + R * Math.cos(a1), cy + R * Math.sin(a1)); g.lineTo(cx + R * Math.cos(a2), cy + R * Math.sin(a2)); }
const code = (q, r) => `${String(q).padStart(3, '0')}·${String(r).padStart(3, '0')}`;
const slug = (q, r) => `${String(q).padStart(3, '0')}-${String(r).padStart(3, '0')}`;

// ---------- климат и регионы ----------
const CLIMATES = [
  { n:'субарктический', t:-7, until:.35 },
  { n:'умеренный', t:0, until:.6 },
  { n:'тёплый умеренный', t:6, until:.775 },
  { n:'средиземноморский', t:11, until:9 },
];
const climateOf = r => CLIMATES.find(c => r / ROWS < c.until);
const regionOf = new Int16Array(ROWS * COLS).fill(-1);
const REGIONS = [];
(function makeRegions() {
  const land = []; for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) if (isLand(q, r)) land.push([q, r]);
  const seeds = [land[Math.floor(land.length / 2)]];
  const dmin = new Float32Array(land.length).fill(1e9);
  while (seeds.length < 16) { const s = seeds[seeds.length - 1]; let bi = 0, bd = -1;
    for (let i = 0; i < land.length; i++) { const d = Math.min(dmin[i], hexDist(s, land[i])); dmin[i] = d; if (d > bd) { bd = d; bi = i; } } seeds.push(land[bi]); }
  const queue = []; seeds.forEach(([q, r], i) => { regionOf[r * COLS + q] = i; queue.push([q, r]); });
  for (let h = 0; h < queue.length; h++) { const [q, r] = queue[h]; const id = regionOf[r * COLS + q];
    for (const [nq, nr] of neighbors(q, r)) if (inMap(nq, nr) && isLand(nq, nr) && regionOf[nr * COLS + nq] < 0) { regionOf[nr * COLS + nq] = id; queue.push([nq, nr]); } }
  for (const [q, r] of land) if (regionOf[r * COLS + q] < 0) { let bi = 0, bd = 1e9; seeds.forEach((s, i) => { const d = hexDist(s, [q, r]); if (d < bd) { bd = d; bi = i; } }); regionOf[r * COLS + q] = bi; }
  seeds.forEach((s, i) => REGIONS.push({ id: i, hexes: 0, rows: 0 }));
  for (const [q, r] of land) { const g = REGIONS[regionOf[r * COLS + q]]; g.hexes++; g.rows += r; }
  REGIONS.forEach(g => { g.climate = climateOf(Math.round(g.rows / g.hexes)); });
})();
const regionAt = (q, r) => isLand(q, r) ? REGIONS[regionOf[r * COLS + q]] : null;
const LAND_HEXES = REGIONS.reduce((a, g) => a + g.hexes, 0);

// ---------- описание клетки ----------
const VEG = {
  F: ['Еловая тайга', 'Смешанный лес', 'Дубрава', 'Сосновый бор'],
  P: ['Тундровая равнина', 'Разнотравье', 'Ковыльная равнина', 'Выжженная равнина'],
  M: ['Мшистый луг', 'Заливной луг', 'Цветущий луг', 'Сухой луг'],
  Y: ['Каменистая пустошь', 'Полынная степь', 'Сухая степь', 'Солончак'],
  H: ['Голые холмы', 'Холмы с перелесками', 'Виноградные склоны', 'Холмы с маквисом'],
  G: ['Скалы', 'Скалистый склон', 'Горный склон', 'Горный склон'],
  N: ['Вечные снега', 'Вечные снега', 'Снежная шапка', 'Снежная шапка'],
};
const VEG_TEXT = {
  F: 'Сомкнутый лес. Можно вести постоянную заготовку дров или вырубить лес целиком.',
  P: 'Открытая ровная земля под пашню, жильё и любые постройки.',
  M: 'Травы для выпаса и сенокоса, плодородная почва.',
  Y: 'Скудная трава и сухая почва: пастбища, полям нужна вода.',
  H: 'Пологие склоны: камень, сады и виноградники, удобная оборона.',
  G: 'Крутые склоны и скалы. Строить можно только шахту или каменоломню.',
  N: 'Вечный снег и лёд. Ни построек, ни урожая.',
};
const ROCKS = {
  G: ['Гранит', 'Сланец', 'Базальт'], N: ['Гранит', 'Базальт'], H: ['Известняк', 'Песчаник', 'Мергель'],
  P: ['Суглинок', 'Чернозём', 'Глина'], M: ['Суглинок', 'Аллювий', 'Чернозём'], Y: ['Песчаник', 'Лёсс', 'Глина'], F: ['Подзол', 'Суглинок', 'Известняк'],
};
const ROCK_MOD = { // добыча камня, кладка, вырубка, посадка, урожай, строительство, передвижение
  'Гранит':[40,20,0,-30,-40,-10,-30],'Сланец':[25,10,0,-25,-35,-5,-25],'Базальт':[35,15,0,-30,-40,-10,-30],
  'Известняк':[30,15,0,-5,-10,0,-10],'Песчаник':[20,10,0,-10,-15,0,-5],'Мергель':[10,5,0,5,5,0,-5],
  'Суглинок':[0,0,0,10,10,5,0],'Чернозём':[-10,-5,0,25,30,0,0],'Глина':[5,15,0,0,0,10,-5],'Аллювий':[-10,-5,0,20,25,-5,0],
  'Лёсс':[-5,0,0,5,5,5,0],'Подзол':[0,0,10,-5,-10,0,-5],
};
const BIOME_MOD = { F:[0,0,40,10,-10,-15,-20], G:[20,0,-20,-30,-40,-30,-50], N:[0,0,-50,-50,-50,-60,-90], H:[10,5,0,-5,-10,-5,-15], P:[0,0,0,5,10,10,0], M:[0,0,0,10,10,5,0], Y:[5,0,-10,-20,-25,5,0] };
const MOD_NAMES = ['Добыча камня','Кладка','Вырубка','Посадка','Сбор урожая','Строительство','Передвижение'];
const WEATHER = ['Ясно','Облачно','Пасмурно','Морось','Туман','Снег'];
// Сколько построек помещается на клетке поверх терейна и какие [П]
const BUILD = {
  P: { slots: 4, list: ['поле', 'огород', 'хижина / дом', 'амбар', 'мастерская', 'казарма', 'частокол', 'святилище'] },
  M: { slots: 3, list: ['пастбище', 'сенокос', 'поле', 'хижина / дом', 'амбар', 'частокол'] },
  Y: { slots: 2, list: ['пастбище', 'хижина', 'амбар', 'сторожевая башня'] },
  F: { slots: 1, list: ['лесосека (постоянная заготовка)', 'охотничья хижина', 'после вырубки — как равнина'] },
  H: { slots: 2, list: ['каменоломня', 'сад / виноградник', 'сторожевая башня', 'каменная стена'] },
  G: { slots: 1, list: ['шахта', 'каменоломня'] },
  N: { slots: 0, list: [] },
  S: { slots: 1, list: ['рыбацкий причал'] },
  D: { slots: 0, list: [] },
};
function locationInfo(q, r) {
  const k = at(q, r), cl = climateOf(r), ci = CLIMATES.indexOf(cl);
  const temp = Math.round(cl.t + (hash(q, r, 5) - .5) * 4 - (k === 'G' ? 6 : k === 'N' ? 12 : k === 'H' ? 2 : 0));
  let w = WEATHER[Math.floor(hash(q >> 3, r >> 3, 9) * 5)]; if (temp <= 0 && (w === 'Морось' || w === 'Пасмурно')) w = 'Снег';
  const coast = neighbors(q, r).some(([nq, nr]) => isLand(nq, nr) !== isLand(q, r));
  if (!B[k].land) return { k, cl, temp, w, coast };
  const veg = VEG[k][ci], rocks = ROCKS[k], rock = rocks[Math.floor(hash(q >> 2, r >> 2, 3) * rocks.length)];
  const mods = MOD_NAMES.map((n, i) => [n, ROCK_MOD[rock][i] + BIOME_MOD[k][i]]).filter(([, v]) => v);
  const stars = 1 + Math.floor(hash(q, r, 7) * 5);
  const score = mods.reduce((a, [, v]) => a + v, 0);
  const tstars = Math.max(1, Math.min(5, Math.round(3 + score / 40)));
  return { k, cl, temp, w, coast, veg, rock, mods, stars, tstars };
}

// ---------- отрисовка рельефа одной клетки (detail 0 — обзор, 1 — подробно) ----------
function tree(g, x, y, s, conifer, tone) {
  g.fillStyle = '#4a3420'; g.fillRect(x - .35, y, .7, s * .5);
  g.fillStyle = tone; g.strokeStyle = 'rgba(20,40,15,.7)'; g.lineWidth = .4;
  g.beginPath(); if (conifer) { g.moveTo(x, y - s * 1.4); g.lineTo(x + s * .7, y + s * .2); g.lineTo(x - s * .7, y + s * .2); g.closePath(); } else g.arc(x, y - s * .5, s * .75, 0, 7);
  g.fill(); g.stroke();
}
function rock(g, x, y, s, snow) {
  g.fillStyle = snow ? '#fbfaf6' : '#9a9184'; g.strokeStyle = '#4b4136'; g.lineWidth = .5;
  g.beginPath(); g.moveTo(x - s, y + s * .5); g.lineTo(x - s * .3, y - s); g.lineTo(x + s * .2, y - s * .4); g.lineTo(x + s * .5, y - s * .8); g.lineTo(x + s, y + s * .5); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = snow ? '#d9dde3' : '#6e665b'; g.beginPath(); g.moveTo(x - s * .3, y - s); g.lineTo(x + s * .2, y - s * .4); g.lineTo(x + s * .05, y + s * .5); g.lineTo(x - s * .6, y + s * .5); g.closePath(); g.fill();
}
function relief(g, q, r, detail) {
  const k = GRID[r][q], [cx, cy] = center(q, r), ci = CLIMATES.indexOf(climateOf(r));
  if (k === 'F') { const n = detail ? 9 : 3; for (let i = 0; i < n; i++) { const x = cx + (hash(q, r, i) - .5) * 22, y = cy + (hash(q, r, i + 20) - .5) * 20; const conifer = ci === 0 || hash(q, r, i + 40) < (ci === 1 ? .5 : .15);
      tree(g, x, y, (detail ? 2.6 : 4.2) + hash(q, r, i + 60) * 1.2, conifer, shade(conifer ? '#3d6334' : '#5d7f3c', .85 + hash(q, r, i + 80) * .3)); } }
  else if (k === 'G' || k === 'N') { const n = detail ? 2 : 1; for (let i = 0; i < n; i++) rock(g, cx + (n > 1 ? (i - .5) * 9 : 0) + (hash(q, r, i) - .5) * 4, cy + (hash(q, r, i + 3) - .5) * 4 + 2, (detail ? 6.5 : 9) + hash(q, r, i + 5) * 2.5, k === 'N' || hash(q, r, i + 9) < .1); }
  else if (k === 'H') { g.strokeStyle = 'rgba(95,75,50,.75)'; g.lineWidth = detail ? 1 : 1.6; g.beginPath(); const x = cx + (hash(q, r, 1) - .5) * 6, y = cy + (hash(q, r, 2) - .5) * 6; g.arc(x, y + 6, 8, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    if (detail && hash(q, r, 4) < .35) tree(g, cx + 5, cy - 4, 2.4, ci === 0, '#56753a'); }
  else if (detail && (k === 'P' || k === 'M' || k === 'Y')) { g.strokeStyle = k === 'M' ? 'rgba(80,110,50,.6)' : k === 'Y' ? 'rgba(150,110,60,.55)' : 'rgba(130,135,70,.55)'; g.lineWidth = .6; g.beginPath();
    for (let i = 0; i < 3; i++) { const x = cx + (hash(q, r, i) - .5) * 18, y = cy + (hash(q, r, i + 5) - .5) * 16; g.moveTo(x - 1.5, y - 1.5); g.lineTo(x, y + .8); g.lineTo(x + 1.5, y - 1.5); } g.stroke();
    if (k === 'M' && hash(q, r, 11) < .2) tree(g, cx + (hash(q, r, 12) - .5) * 12, cy, 2.4, ci === 0, '#5d7f3c'); }
  else if (k === 'D' && hash(q, r, 2) < (detail ? .1 : .03)) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = detail ? .7 : 1.4; g.beginPath(); g.moveTo(cx - 6, cy); g.quadraticCurveTo(cx - 3, cy - 3, cx, cy); g.quadraticCurveTo(cx + 3, cy + 3, cx + 6, cy); g.stroke(); }
}
// береговая кромка и реки в прямоугольнике гексов
function coastAndRivers(g, q0, r0, q1, r1, lw = 1) { coast(g, q0, r0, q1, r1, lw); rivers(g, lw); }
function coast(g, q0, r0, q1, r1, lw = 1) {
  g.beginPath();
  for (let r = Math.max(0, r0); r <= Math.min(ROWS - 1, r1); r++) for (let q = Math.max(0, q0); q <= Math.min(COLS - 1, q1); q++) { if (!isLand(q, r)) continue; const [cx, cy] = center(q, r);
    neighbors(q, r).forEach(([nq, nr], i) => { if (!isLand(nq, nr)) edge(g, cx, cy, SIDE[i]); }); }
  g.strokeStyle = 'rgba(250,245,225,.55)'; g.lineWidth = 3 * lw; g.stroke(); g.strokeStyle = 'rgba(70,60,40,.5)'; g.lineWidth = .8 * lw; g.stroke();
}
function rivers(g, lw = 1) {
  for (const line of RIVERS) { g.beginPath(); line.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = '#4f8fb0'; g.lineWidth = 3.2 * lw; g.stroke(); g.strokeStyle = '#9fd0e6'; g.lineWidth = 1.2 * lw; g.stroke(); }
}
function regionEdges(g, q0, r0, q1, r1, lw = 1) {
  g.save(); g.strokeStyle = 'rgba(90,60,30,.7)'; g.lineWidth = 1.4 * lw; g.setLineDash([4 * lw, 4 * lw]); g.beginPath();
  for (let r = Math.max(0, r0); r <= Math.min(ROWS - 1, r1); r++) for (let q = Math.max(0, q0); q <= Math.min(COLS - 1, q1); q++) { if (!isLand(q, r)) continue; const [cx, cy] = center(q, r), me = regionOf[r * COLS + q];
    neighbors(q, r).forEach(([nq, nr], i) => { if (inMap(nq, nr) && isLand(nq, nr) && regionOf[nr * COLS + nq] !== me && (nr * COLS + nq) > (r * COLS + q)) edge(g, cx, cy, SIDE[i]); }); }
  g.stroke(); g.restore();
}
// размытая цветовая подложка всего мира (рисованный вид)
function baseLayer(sc) {
  const WW = (COLS + 0.5) * W, WH = (ROWS * 1.5 + 0.5) * R;
  const mk = () => { const c = document.createElement('canvas'); c.width = Math.ceil(WW * sc); c.height = Math.ceil(WH * sc); return c; };
  const fills = mk(), f = fills.getContext('2d'); f.scale(sc, sc);
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) { const k = GRID[r][q], [cx, cy] = center(q, r); hexPath(f, cx, cy, R + .8); f.fillStyle = B[k].land ? shade(B[k].c, .96 + hash(q, r) * .08) : B[k].c; f.fill(); }
  const base = mk(), g = base.getContext('2d');
  g.filter = `blur(${Math.max(2, Math.round(9 * sc))}px)`; g.drawImage(fills, 0, 0); g.filter = 'none';
  if (!('filter' in g)) g.drawImage(fills, 0, 0);
  g.scale(sc, sc);
  for (let i = 0; i < 60000; i++) { const x = hash(i, 1, 1) * WW, y = hash(i, 2, 2) * WH; g.fillStyle = hash(i, 3) < .5 ? 'rgba(60,40,20,.07)' : 'rgba(255,255,240,.09)'; g.fillRect(x, y, 3, 3); }
  return base;
}

window.WORLD = { GRID, ROWS, COLS, R, W, B, RIVERS, CLIMATES, REGIONS, LAND_HEXES, BUILD, VEG_TEXT,
  center, hash, toCube, fromCube, inMap, at, isLand, neighbors, hexDist, disk, shade, hexPath, edge, code, slug,
  climateOf, regionAt, locationInfo, tree, rock, relief, coastAndRivers, coast, rivers, regionEdges, baseLayer,
  WORLD_W: (COLS + 0.5) * W, WORLD_H: (ROWS * 1.5 + 0.5) * R };
})();
