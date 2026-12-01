/* Ավտոմատ գեներացված՝ tools/epd-schema/gen-fields.mjs (աղբյուր՝ docs/epd-schema/meta_field.json). ձեռքով չխմբագրել */
export const EPD_FIELDS = {
 "de_financialmeanscash": [
  {
   "field": "natureofrelationship",
   "kind": "text",
   "label": "Հայտարարատուի և երրորդ անձի միջև առկա կապի բնույթը"
  },
  {
   "field": "amountatendofyear",
   "kind": "money",
   "label": "Տվյալ տարվա վերջում առկա կանխիկ գումարը և արժույթը"
  },
  {
   "field": "amountatnomineedate",
   "kind": "money",
   "label": "Առկա կանխիկ դրամի գումարը և արժույթը"
  },
  {
   "field": "sourceoforiginatnomineedate",
   "kind": "classifier",
   "label": "Առկա կանխիկ դրամի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "amountatbeginningofyear",
   "kind": "money",
   "label": "Տվյալ տարվա սկզբում առկա կանխիկ դրամի գումարը և արժույթը"
  },
  {
   "field": "sourceoforiginatbeginningofyear",
   "kind": "classifier",
   "label": "Տվյալ տարվա սկզբում առկա կանխիկ դրամի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "amountatassumptionorterminationdate",
   "kind": "money",
   "label": "Պաշտոնի ստանձման կամ դադարեցման օրվա դրությամբ առկա կանխիկ միջոցի գումարը և արժույթը"
  },
  {
   "field": "sourceoforiginatassumptionorterminationdate",
   "kind": "classifier",
   "label": "Պաշտոնի ստանձման կամ դադարեցման օրվա դրությամբ առկա կանխիկ միջոցի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "ownerfullname",
   "kind": "text",
   "label": "Կանխիկ դրամի սեփականատիրոջ անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "sourceoforiginatendofyear",
   "kind": "classifier",
   "label": "Տվյալ տարվա վերջում առկա կանխիկ դրամի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Հայտարարատուի կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "description",
   "kind": "text",
   "label": "Նկարագրություն"
  }
 ],
 "de_financialmeansbankaccountbalances": [
  {
   "field": "bankcity",
   "kind": "text",
   "label": "Քաղաքը"
  },
  {
   "field": "natureofrelationship",
   "kind": "text",
   "label": "Հայտարարատուի և երրորդ անձի միջև առկա կապի բնույթը"
  },
  {
   "field": "description",
   "kind": "text",
   "label": "Նկարագրություն"
  },
  {
   "field": "sourceoforiginatnomineedate",
   "kind": "classifier",
   "label": "Առկա կանխիկ դրամի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "amountatnomineedate",
   "kind": "money",
   "label": "Առկա դրամական միջոցի գումարը և արժույթը"
  },
  {
   "field": "bankname",
   "kind": "text",
   "label": "Բանկի անվանումը (ՀՀ տարածքից դուրս գտնվող բանկի դեպքում)"
  },
  {
   "field": "amountatbeginningofyear",
   "kind": "money",
   "label": "Տվյալ տարվա սկզբում առկա դրամական միջոցի գումարը և արժույթը"
  },
  {
   "field": "sourceoforigine",
   "kind": "classifier",
   "label": "Ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "amountatendofyear",
   "kind": "money",
   "label": "Տվյալ տարվա վերջում առկա դրամական միջոցի գումարը և արժույթը"
  },
  {
   "field": "amountatassumptionorterminationdate",
   "kind": "money",
   "label": "Պաշտոնի ստանձնման կամ դադարեցման օրվա դրությամբ առկա դրամական միջոցի գումարը և արժույթը"
  },
  {
   "field": "ownerfullname",
   "kind": "text",
   "label": "Բանկային հաշիվների մնացորդների սեփականատիրոջ անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "bankaddress",
   "kind": "text",
   "label": "Բանկի գտնվելու վայրը (ՀՀ տարածքից դուրս գտնվող բանկի դեպքում)"
  }
 ],
 "de_financialmeanselectronicaccountsandcryptocurrencies": [
  {
   "field": "natureofrelationship",
   "kind": "text",
   "label": "Հայտարարատուի և երրորդ անձի միջև կապի բնույթը"
  },
  {
   "field": "amountatbeginningofyear",
   "kind": "money",
   "label": "Տվյալ տարվա սկզբում առկա դրամական միջոցի գումարը"
  },
  {
   "field": "typeatbeginningofyear",
   "kind": "text",
   "label": "Տեսակը (Տարվա սկզբում)"
  },
  {
   "field": "typeatendofyear",
   "kind": "text",
   "label": "Տեսակը (Տարվա վերջում)"
  },
  {
   "field": "typeatassumptionorterminationdate",
   "kind": "text",
   "label": "Տեսակը (Պաշտոնի ստանձման կամ դադարեցման)"
  },
  {
   "field": "description",
   "kind": "text",
   "label": "Նկարագրություն"
  },
  {
   "field": "amountatnomineedate",
   "kind": "money",
   "label": "Առկա դրամական միջոցի գումարը և արժույթը"
  },
  {
   "field": "sourceoforiginatnomineedate",
   "kind": "classifier",
   "label": "Առկա կանխիկ դրամի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "sourceoforiginatbeginningofyear",
   "kind": "classifier",
   "label": "Տվյալ տարվա սկզբում առկա դրամական միջոցի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "amountatendofyear",
   "kind": "money",
   "label": "Տվյալ տարվա վերջում առկա դրամական միջոցի գումարը և արժույթը"
  },
  {
   "field": "sourceoforiginatassumptionorterminationdate",
   "kind": "classifier",
   "label": "Պաշտոնի ստանձնման կամ դադարեցման օրվա դրությամբ առկա էլեկտրոնային հաշվի կամ կրիպտոարժույթի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "amountatassumptionorterminationdate",
   "kind": "money",
   "label": "Պաշտոնի ստանձնման կամ դադարեցման օրվա դրությամբ առկա էլեկտրոնային հաշվի կամ կրիպտոարժույթի գումարը և արժույթը"
  },
  {
   "field": "ownerfullname",
   "kind": "text",
   "label": "Էլեկտրոնային հաշիվների և կրիպտոարժույթի սեփականատիրոջ անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  }
 ],
 "de_loansanddepositsloandetails": [
  {
   "field": "natureofrelationship",
   "kind": "text",
   "label": "Կողմերի միջև կապի բնույթը"
  },
  {
   "field": "street",
   "kind": "text",
   "label": "Փողոց"
  },
  {
   "field": "buildingtype",
   "kind": "text",
   "label": "Շինության տիպ"
  },
  {
   "field": "buildinghouse",
   "kind": "text",
   "label": "Շենք/տուն"
  },
  {
   "field": "apartment",
   "kind": "text",
   "label": "Բնակարան"
  },
  {
   "field": "interestrate",
   "kind": "number",
   "label": "Փոխառության տոկոսադրույքը"
  },
  {
   "field": "amountatendofyear",
   "kind": "money",
   "label": "Տվյալ տարվա վերջում առկա փոխառության գումարը"
  },
  {
   "field": "amountatbeginningofyear",
   "kind": "money",
   "label": "Տվյալ տարվա սկզբում առկա փոխառության գումարը"
  },
  {
   "field": "debtoraddress",
   "kind": "text",
   "label": "Պարտապանի հասցեն"
  },
  {
   "field": "amountatnomineedate",
   "kind": "money",
   "label": "Տրված փոխառության գումարը և արժույթը"
  },
  {
   "field": "foreignaddress",
   "kind": "text",
   "label": "Այլ երկրում հասցեն"
  },
  {
   "field": "amountpaidduringyear",
   "kind": "money",
   "label": "Տվյալ տարվա ընթացքում հանձնված փոխառության գումարը և արժույթը (եթե գերազանցում է 1 մլն ՀՀ դրամը)"
  },
  {
   "field": "amountrepaidduringyear",
   "kind": "money",
   "label": "Տվյալ տարվա ընթացքում վերադարձված փոխառության գումարը և արժույթը (եթե գերազանցում է 1 մլն ՀՀ դրամը) (եթե գերազանցում է 1 մլն ՀՀ դրամը)"
  },
  {
   "field": "amountatassumptionorterminationdate",
   "kind": "money",
   "label": "Պաշտոնի ստանձման կամ դադարեցման օրվա դրությամբ առկա փոխառության արժույթը"
  },
  {
   "field": "counterpartfullname",
   "kind": "text",
   "label": "Երրորդ կողմի անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "debtorname",
   "kind": "text",
   "label": "Պարտապանի անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "location3",
   "kind": "text",
   "label": "Համայնք"
  },
  {
   "field": "location4",
   "kind": "text",
   "label": "Վարչական շրջան"
  }
 ],
 "de_loansanddepositsdepositdetails": [
  {
   "field": "bankcity",
   "kind": "text",
   "label": "Բանկի գտնվելու քաղաքը"
  },
  {
   "field": "natureofrelationship",
   "kind": "text",
   "label": "Հայտարարատուի և երրորդ անձի միջև կապի բնույթը"
  },
  {
   "field": "originofdeposite",
   "kind": "classifier",
   "label": "Տվյալ բանկում առկա ավանդի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "amountofdeposit",
   "kind": "money",
   "label": "Տվյալ բանկում առկա ավանդի գումարը և արժույթը"
  },
  {
   "field": "amountatbeginningofyear",
   "kind": "money",
   "label": "Տվյալ տարվա սկզբում տվյալ բանկում առկա ավանդի գումարը և արժույթը"
  },
  {
   "field": "amountatendofyear",
   "kind": "money",
   "label": "Տվյալ տարվա վերջում տվյալ բանկում առկա ավանդի գումարը և արժույթը"
  },
  {
   "field": "bankname",
   "kind": "text",
   "label": "Բանկի անվանումը (ՀՀ տարածքից դուրս գտնվող բանկի դեպքում)"
  },
  {
   "field": "thirdpersonfullname",
   "kind": "text",
   "label": "Երրորդ կողմի անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "amountatassumptionorterminationdate",
   "kind": "money",
   "label": "Պաշտոնի ստանձման կամ դադարեցման օրվա դրությամբ առկա բանկային ավանդի գումարը և արժույթը"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "bankaddress",
   "kind": "text",
   "label": "Բանկի գտնվելու վայրը (ՀՀ տարածքից դուրս գտնվող բանկի դեպքում)"
  }
 ],
 "de_revenuesincomes": [
  {
   "field": "incometype",
   "kind": "classifier",
   "label": "Եկամտի տեսակը",
   "lookup": "c_incometype"
  },
  {
   "field": "street",
   "kind": "text",
   "label": "Փողոց"
  },
  {
   "field": "buildingtype",
   "kind": "text",
   "label": "Շինության տիպ"
  },
  {
   "field": "buildinghouse",
   "kind": "text",
   "label": "Շենք/տուն"
  },
  {
   "field": "apartment",
   "kind": "text",
   "label": "Բնակարան"
  },
  {
   "field": "amount",
   "kind": "money",
   "label": "Ստացված եկամտի գին և արժույթ"
  },
  {
   "field": "naturalproductsamount",
   "kind": "money",
   "label": "Բնամթերային ձևով ստացված եկամտի արժեքը"
  },
  {
   "field": "foreignaddress",
   "kind": "text",
   "label": "Այլ երկրում հասցեն"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "address",
   "kind": "text",
   "label": "Եկամուտ վճարողի հասցեն"
  },
  {
   "field": "natureofrelationshipwithpayer",
   "kind": "text",
   "label": "Հայտարարատուի և եկամուտ վճարողի միջև առկա կապի բնույթը"
  },
  {
   "field": "incomepayerfullname",
   "kind": "text",
   "label": "Եկամուտ վճարող կազմակերպության անվանումը կամ ֆիզիկական անձի անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "description",
   "kind": "text",
   "label": "Նկարագրություն"
  },
  {
   "field": "location3",
   "kind": "text",
   "label": "Համայնք"
  },
  {
   "field": "location4",
   "kind": "text",
   "label": "Վարչական շրջան"
  },
  {
   "field": "tin",
   "kind": "text",
   "label": "ՀՎՀՀ"
  },
  {
   "field": "sourcecategory",
   "kind": "text",
   "label": "Source Category"
  }
 ],
 "de_revenuesremainingprincipals": [
  {
   "field": "hasmortgage",
   "kind": "classifier",
   "label": "Has Mortgage",
   "lookup": "c_yesno"
  },
  {
   "field": "type",
   "kind": "classifier",
   "label": "Տեսակ",
   "lookup": "c_revenuesremainingprincipalstype"
  },
  {
   "field": "loanbalance",
   "kind": "money",
   "label": "Փոխառության մնացորդի չափը"
  },
  {
   "field": "loaninterestrate",
   "kind": "number",
   "label": "Փոխառության տոկոսադրույքը"
  },
  {
   "field": "loanpurpose",
   "kind": "text",
   "label": "Փոխառության նպատակային նշանակությունը"
  },
  {
   "field": "creditprincipalbalance",
   "kind": "money",
   "label": "Վարկի մայր գումարի մնացորդի չափը"
  },
  {
   "field": "creditpurpose",
   "kind": "text",
   "label": "Վարկի նպատակային նշանակությունը"
  },
  {
   "field": "subjectofmortgage",
   "kind": "text",
   "label": "Հիփոթեքի դեպքում՝ հիփոթեքի առարկան"
  },
  {
   "field": "street",
   "kind": "text",
   "label": "Փողոց"
  },
  {
   "field": "buildingtype",
   "kind": "text",
   "label": "Շինության տիպ"
  },
  {
   "field": "buildinghouse",
   "kind": "text",
   "label": "Շենք/տուն"
  },
  {
   "field": "apartment",
   "kind": "text",
   "label": "Բնակարան"
  },
  {
   "field": "mortgageaddress",
   "kind": "text",
   "label": "Հիփոթեքի դեպքում՝ հիփոթեքի առարկայի գտնվելու վայրը"
  },
  {
   "field": "address",
   "kind": "text",
   "label": "Վարկատուի կամ փոխատուի հասցեն"
  },
  {
   "field": "location4",
   "kind": "text",
   "label": "Թաղամաս"
  },
  {
   "field": "foreignaddress",
   "kind": "text",
   "label": "Այլ երկրում հասցեն"
  },
  {
   "field": "lenderfullname",
   "kind": "text",
   "label": "Վարկատուի կամ փոխատուի անվանումը կամ անունը, ազգանունը և հայրանունը"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "location3",
   "kind": "text",
   "label": "Համայնք"
  }
 ],
 "de_realestatedetails": [
  {
   "field": "areaattheendoftheyear",
   "kind": "number",
   "label": "Անշարժ գույքի մակերեսը (տարվա վերջում)"
  },
  {
   "field": "advertiserportionattheendoftheyear",
   "kind": "text",
   "label": "Հայտարարատու սեփականատիրոջ բաժինը (տարվա վերջում)"
  },
  {
   "field": "coownerportionattheendoftheyear",
   "kind": "text",
   "label": "Համասեփականատիրոջ բաժինը (տարվա վերջում)"
  },
  {
   "field": "coownerfullnameattheendoftheyear",
   "kind": "text",
   "label": "Համասեփականատիրոջ անունը, ազգանունը, հայրանունը (տարվա վերջում)"
  },
  {
   "field": "natureofrelationshipwithcoownerattheendoftheyear",
   "kind": "text",
   "label": "Համասեփականատիրոջ հետ առկա կապի բնույթը (տարվա վերջում)"
  },
  {
   "field": "location3attheendoftheyear",
   "kind": "text",
   "label": "Համայնք"
  },
  {
   "field": "location4attheendoftheyear",
   "kind": "text",
   "label": "Վարչական շրջան"
  },
  {
   "field": "streetattheendoftheyear",
   "kind": "text",
   "label": "Փողոց"
  },
  {
   "field": "buildingtypeattheendoftheyear",
   "kind": "text",
   "label": "Շինության տիպ"
  },
  {
   "field": "buildinghouseattheendoftheyear",
   "kind": "text",
   "label": "Շենք/Տուն"
  },
  {
   "field": "apartmentattheendoftheyear",
   "kind": "text",
   "label": "Բնակարան"
  },
  {
   "field": "foreignaddressattheendoftheyear",
   "kind": "text",
   "label": "Այլ երկրում հասցեն"
  },
  {
   "field": "codeattheendoftheyear",
   "kind": "text",
   "label": "Անշարժ գույքի հաշվառման համարը (տարվա վերջում)"
  },
  {
   "field": "realestatetypeattheendoftheyear",
   "kind": "classifier",
   "label": "Անշարժ գույքի տեսակը (տարվա վերջում)",
   "lookup": "c_realestatetype"
  },
  {
   "field": "realestatetype",
   "kind": "classifier",
   "label": "Անշարժ գույքի տեսակը",
   "lookup": "c_realestatetype"
  },
  {
   "field": "description",
   "kind": "text",
   "label": "Նկարագրություն"
  },
  {
   "field": "code",
   "kind": "text",
   "label": "Անշարժ գույքի հաշվառման համարը"
  },
  {
   "field": "dealmethod",
   "kind": "classifier",
   "label": "Գործարքի եղանակը",
   "lookup": "c_dealmethod"
  },
  {
   "field": "dealamount",
   "kind": "money",
   "label": "Գործարքի գինը և արժույթը"
  },
  {
   "field": "natureofrelationshipwithowner",
   "kind": "text",
   "label": "Հայտարարատուի և սեփականատիրոջ միջև կապի բնույթը"
  },
  {
   "field": "counterpartfullname",
   "kind": "text",
   "label": "Գործարքի մյուս կողմի անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "counterpartaddress",
   "kind": "text",
   "label": "Գործարքի մյուս կողմի հասցեն"
  },
  {
   "field": "area",
   "kind": "number",
   "label": "Անշարժ գույքի մակերեսը (քմ)"
  },
  {
   "field": "street",
   "kind": "text",
   "label": "Փողոց"
  },
  {
   "field": "buildingtype",
   "kind": "text",
   "label": "Շինության տիպ"
  },
  {
   "field": "buildinghouse",
   "kind": "text",
   "label": "Շենք/տուն"
  },
  {
   "field": "apartment",
   "kind": "text",
   "label": "Բնակարան"
  },
  {
   "field": "foreignaddress",
   "kind": "text",
   "label": "Այլ երկրում հասցեն"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "location3",
   "kind": "text",
   "label": "Համայնք"
  },
  {
   "field": "coownerfullname",
   "kind": "text",
   "label": "Համասեփականատիրոջ անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "ownerfullname",
   "kind": "text",
   "label": "Գույքի սեփականատիրոջ անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "natureofrelationshipwithcoowner",
   "kind": "text",
   "label": "Հայտարարատուի և համասեփականատիրոջ միջև կապի բնույթը"
  },
  {
   "field": "location4",
   "kind": "text",
   "label": "Վարչական շրջան"
  },
  {
   "field": "coownerportion",
   "kind": "text",
   "label": "Համասեփականատիրոջ բաժինը"
  },
  {
   "field": "advertiserportion",
   "kind": "text",
   "label": "Հայտարարատուի բաժինը"
  },
  {
   "field": "purposeofuse",
   "kind": "text",
   "label": "Օգտագործման նշանակությունը"
  }
 ],
 "de_vehicledetails": [
  {
   "field": "vin",
   "kind": "text",
   "label": "Նույնականացման համար"
  },
  {
   "field": "description",
   "kind": "text",
   "label": "Նկարագրություն"
  },
  {
   "field": "dealmethod",
   "kind": "classifier",
   "label": "Գործարքի եղանակը",
   "lookup": "c_dealmethod"
  },
  {
   "field": "dealamount",
   "kind": "money",
   "label": "Գործարքի գինը և արժույթը"
  },
  {
   "field": "natureofrelationshipwithowner",
   "kind": "text",
   "label": "Հայտարարատուի և սեփականատիրոջ միջև կապի բնույթը"
  },
  {
   "field": "addressofotherparty",
   "kind": "text",
   "label": "Գործարքի մյուս կողմի հասցեն"
  },
  {
   "field": "availableattheendoftheyear",
   "kind": "classifier",
   "label": "Առկայություն տարվա վերջում",
   "lookup": "c_yesno"
  },
  {
   "field": "counterpartfullname",
   "kind": "text",
   "label": "Գործարքի մյուս կողմի անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "ownerfullname",
   "kind": "text",
   "label": "Գույքի սեփականատիրոջ անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "vehiclemakestring",
   "kind": "text",
   "label": "Մակնիշը"
  },
  {
   "field": "vehiclemodelstring",
   "kind": "text",
   "label": "Սերիա"
  },
  {
   "field": "registrationnumber",
   "kind": "text",
   "label": "Registration Number"
  }
 ],
 "de_expensesdetails": [
  {
   "field": "expensetype",
   "kind": "classifier",
   "label": "Ծախսի տեսակ",
   "lookup": "c_expensetype"
  },
  {
   "field": "expensesummary",
   "kind": "text",
   "label": "Ծախսի բովանդակություն"
  },
  {
   "field": "amount",
   "kind": "money",
   "label": "Ծախսի չափը և արժույթը"
  },
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Հայտարարատու կարգավիճակը",
   "lookup": "c_familymembertype"
  }
 ],
 "de_contractsupon5mlndetails": [
  {
   "field": "contracttype",
   "kind": "text",
   "label": "Պայմանագրի տեսակը"
  },
  {
   "field": "contractsubject",
   "kind": "text",
   "label": "Պայմանագրի առարկան"
  },
  {
   "field": "counterpartname",
   "kind": "text",
   "label": "Պայմանագրի կողմը/կողմերը"
  },
  {
   "field": "actualcost",
   "kind": "number",
   "label": "Փաստացի վճարված գումարն ըստ պայմանագրի/ ՀՀ դրամ"
  },
  {
   "field": "cost",
   "kind": "number",
   "label": "Գինը (արժեքը)/ՀՀ դրամ"
  },
  {
   "field": "counterpartaddress",
   "kind": "text",
   "label": "Պայմանագրի կողմի(ՀՀ պետական մարմին, համայնք) հասցե"
  },
  {
   "field": "contractholder",
   "kind": "text",
   "label": "Պաշտոն զբաղեցնող անձը, նրա ընտանիքի անդամը և (կամ) նրա(նց) մասնակցությամբ կազմակերպությունը, որի հետ կնքվել է պայմանագիր"
  },
  {
   "field": "contractsigningprocessinformation",
   "kind": "text",
   "label": "Տվյալներ պայմանագրի կնքման գործընթացի մասին"
  }
 ],
 "de_membershipinpartiesdetails": [
  {
   "field": "partyname",
   "kind": "text",
   "label": "Կուսակցության անվանումը"
  },
  {
   "field": "statusinparty",
   "kind": "text",
   "label": "Կուսակցությունում անձի կարգավիճակը"
  },
  {
   "field": "registrationnumber",
   "kind": "text",
   "label": "Registration Number"
  }
 ],
 "de_integrityworkpositions": [
  {
   "field": "institutionname",
   "kind": "text",
   "label": "Հաստատության անվանումը"
  },
  {
   "field": "position",
   "kind": "text",
   "label": "Զբաղեցրած պաշտոնը"
  },
  {
   "field": "terminationreason",
   "kind": "text",
   "label": "Աշխատանքը դադարեցնելու պատճառը (եթե առկա է)"
  }
 ],
 "de_integrityinterestspublicofficerelatives": [
  {
   "field": "relationwithnominee",
   "kind": "classifier",
   "label": "Կապը թեկնածուի հետ",
   "lookup": "c_relationwithnominee"
  },
  {
   "field": "employername",
   "kind": "text",
   "label": "Գործատուի անվանումը"
  },
  {
   "field": "position",
   "kind": "text",
   "label": "Զբաղեցրած պաշտոնը"
  },
  {
   "field": "relativefullname",
   "kind": "text",
   "label": "Անունը, ազգանունը, հայրանունը"
  }
 ],
 "de_integrityinterestspartymembership": [
  {
   "field": "memberfullname",
   "kind": "text",
   "label": "Կուսակցության անդամ հանդիսացող թեկնածուի անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "statusinparty",
   "kind": "text",
   "label": "Կուսակցությունում թեկնածուի կարգավիճակը"
  },
  {
   "field": "partyname",
   "kind": "text",
   "label": "Կուսակցության անվանումը"
  },
  {
   "field": "terminationreason",
   "kind": "text",
   "label": "Կուսակցությունից դուրս գալու պատճառը (եթե վերաբերելի է)"
  }
 ],
 "de_integrityliabilitydisciplinary": [
  {
   "field": "organizationname",
   "kind": "text",
   "label": "Հաստատության (կազմակերպության) անվանումը"
  },
  {
   "field": "basis",
   "kind": "text",
   "label": "Կարգապահական պատասխանատվության հիմքը"
  },
  {
   "field": "liabilitytype",
   "kind": "text",
   "label": "Կարգապահական պատասխանատվության տեսակը"
  }
 ],
 "de_integrityliabilitydisciplinaryadditionalinformation": [
  {
   "field": "appealinformationandgrounds",
   "kind": "text",
   "label": "Տեղեկություններ, եթե կարգապահական պատասխանատվության ենթարկելու վերաբերյալ որոշումը բողոքարկվել է և բողոքարկման հիմքը"
  },
  {
   "field": "appellationfinalresult",
   "kind": "text",
   "label": "Բողոքարկման արդյունքում կայացված ուժի մեջ մտած և վերջնական որոշումը (գործի համարը) (եթե վերաբերելի է)"
  },
  {
   "field": "circumstancesdescription",
   "kind": "text",
   "label": "Հանգամանքների ամբողջական նկարագրությունը"
  }
 ],
 "de_integrityliabilityadministrativeadditionalinformation": [
  {
   "field": "appellationfinalresult",
   "kind": "text",
   "label": "Բողոքարկման արդյունքում կայացված՝ ուժի մեջ մտած և վերջնական որոշումը (գործի համարը) (եթե վերաբերելի է)"
  },
  {
   "field": "appellationparty",
   "kind": "text",
   "label": "Բողոքարկման կողմը (եթե վերաբերելի է)"
  },
  {
   "field": "appealinformationandgrounds",
   "kind": "text",
   "label": "Տեղեկություներ, եթե վարչական պատասխանատվության ենթարկելու վերաբերյալ որոշումը բողոքարկվել է և բողոքարկման հիմքը"
  },
  {
   "field": "circumstancesdescription",
   "kind": "text",
   "label": "Հանգամանքների ամբողջական նկարագրությունը"
  }
 ],
 "de_integrityliabilityconviction": [
  {
   "field": "punishmenttype",
   "kind": "text",
   "label": "Պատժի տեսակը"
  },
  {
   "field": "casenumber",
   "kind": "text",
   "label": "Դատական գործի համարը"
  },
  {
   "field": "criminalcodearticle",
   "kind": "text",
   "label": "Քրեական օրենսգրքի հոդվածը"
  },
  {
   "field": "punishmentamount",
   "kind": "text",
   "label": "Պատժի չափը"
  },
  {
   "field": "additionalinformation",
   "kind": "text",
   "label": "Լրացուցիչ տեղեկություններ"
  }
 ],
 "de_integrityliabilityrevocatedconviction": [
  {
   "field": "criminalcodebasis",
   "kind": "text",
   "label": "Քրեական օրենսգրքի հիմքը"
  },
  {
   "field": "judicialcasenumber",
   "kind": "text",
   "label": "Դատական գործի համարը"
  },
  {
   "field": "additionalinformation",
   "kind": "text",
   "label": "Լրացուցիչ տեղեկություններ"
  }
 ],
 "de_integrityliabilityunfulfilledterminatedprosecutions": [
  {
   "field": "basisarticle",
   "kind": "text",
   "label": "ՀՀ քրեական դատավարության օրենսգրքի՝ հիմք հանդիսացած հոդվածը"
  },
  {
   "field": "prosecutingauthority",
   "kind": "text",
   "label": "Քրեական հետապնդում իրականացնող մարմինը"
  },
  {
   "field": "prosecutiondecision",
   "kind": "text",
   "label": "Քրեական հետապնդման մարմնի կողմից կայացված որոշումը"
  }
 ],
 "de_integrityliabilityadministrative": [
  {
   "field": "liabilitytype",
   "kind": "text",
   "label": "Վարչական պատասխանատվության տեսակը"
  },
  {
   "field": "basis",
   "kind": "text",
   "label": "Վարչական պատասխանատվության հիմքը"
  },
  {
   "field": "applyingbody",
   "kind": "text",
   "label": "Վարչական պատասխանատվություն կիրառող մարմինը"
  }
 ],
 "de_integrityliabilitycivilcaseparticipation": [
  {
   "field": "casenumber",
   "kind": "text",
   "label": "Քաղաքացիական գործի համարը"
  },
  {
   "field": "actnature",
   "kind": "text",
   "label": "Դատական ակտի բնույթը (հակիրճ նկարագրություն)"
  },
  {
   "field": "additionalinformation",
   "kind": "text",
   "label": "Լրացուցիչ տեղեկություններ"
  },
  {
   "field": "requirement",
   "kind": "text",
   "label": "Պահանջը"
  },
  {
   "field": "partystatus",
   "kind": "text",
   "label": "Կողմի կարգավիճակը"
  }
 ],
 "de_integrityfinancialmeanscash": [
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "description",
   "kind": "text",
   "label": "Նկարագրություն"
  },
  {
   "field": "ownerfullname",
   "kind": "text",
   "label": "Սեփականատիրոջ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "natureofrelationshipwithowner",
   "kind": "text",
   "label": "Տնօրինողի և երրորդ անձի միջև առկա կապի բնույթը"
  },
  {
   "field": "sourceoforigin",
   "kind": "classifier",
   "label": "Առկա կանխիկ դրամի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  },
  {
   "field": "type",
   "kind": "classifier",
   "label": "Տեսակ",
   "lookup": "c_integritycashdetailstype"
  },
  {
   "field": "amount",
   "kind": "money",
   "label": "Առկա կանխիկ դրամի գումարը (չափը) և արժույթը"
  }
 ],
 "de_integrityfinancialmeansbankaccountbalances": [
  {
   "field": "familymembertype",
   "kind": "classifier",
   "label": "Սեփականատիրոջ կարգավիճակը",
   "lookup": "c_familymembertype"
  },
  {
   "field": "natureofrelationshipwithowner",
   "kind": "text",
   "label": "Տնօրինողի և երրորդ անձի միջև առկա կապի բնույթը"
  },
  {
   "field": "amount",
   "kind": "money",
   "label": "Առկա դրամական միջոցի գումարը (չափը) և արժույթը"
  },
  {
   "field": "bankname",
   "kind": "text",
   "label": "Բանկի անվանումը"
  },
  {
   "field": "bankaddress",
   "kind": "text",
   "label": "Բանկի հասցեն (օտարերկրյա բանկի դեպքում)"
  },
  {
   "field": "description",
   "kind": "text",
   "label": "Նկարագրություն"
  },
  {
   "field": "ownerfullname",
   "kind": "text",
   "label": "Բանկային հաշիվների մնացորդների սեփականատիրոջ անվանումը կամ անունը, ազգանունը, հայրանունը"
  },
  {
   "field": "sourceoforigin",
   "kind": "classifier",
   "label": "Առկա դրամական միջոցի ծագման աղբյուրը",
   "lookup": "c_sourceoforigin"
  }
 ]
};
