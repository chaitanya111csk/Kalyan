export interface RawChartTuple {
  date: string;
  open_panna: string;
  jodi: string;
  close_panna: string;
}

// Verified historical records transcribed from the uploaded Kalyan Panel Chart
// (29/12/25 to 16/12/26)
export const KALYAN_CHART_SEED: RawChartTuple[] = [
  // Week 1: 29/12/25 to 04/01/26
  { date: '2026-01-01', open_panna: '556', jodi: '69', close_panna: '667' },
  { date: '2026-01-02', open_panna: '357', jodi: '51', close_panna: '146' },
  { date: '2026-01-03', open_panna: '168', jodi: '58', close_panna: '279' },
  { date: '2026-01-04', open_panna: '248', jodi: '49', close_panna: '135' },

  // Week 2: 05/01/26 to 11/01/26
  { date: '2026-01-05', open_panna: '156', jodi: '25', close_panna: '267' },
  { date: '2026-01-06', open_panna: '467', jodi: '70', close_panna: '578' },
  { date: '2026-01-07', open_panna: '258', jodi: '58', close_panna: '369' },
  { date: '2026-01-08', open_panna: '117', jodi: '92', close_panna: '228' },
  { date: '2026-01-09', open_panna: '237', jodi: '25', close_panna: '348' },
  { date: '2026-01-10', open_panna: '368', jodi: '72', close_panna: '147' },
  { date: '2026-01-11', open_panna: '126', jodi: '92', close_panna: '237' },

  // Week 3: 12/01/26 to 18/01/26
  { date: '2026-01-12', open_panna: '145', jodi: '03', close_panna: '256' },
  { date: '2026-01-13', open_panna: '222', jodi: '69', close_panna: '333' },
  { date: '2026-01-14', open_panna: '677', jodi: '03', close_panna: '788' },
  { date: '2026-01-15', open_panna: '156', jodi: '25', close_panna: '267' },
  { date: '2026-01-16', open_panna: '234', jodi: '92', close_panna: '444' },
  { date: '2026-01-17', open_panna: '148', jodi: '36', close_panna: '259' },
  { date: '2026-01-18', open_panna: '127', jodi: '06', close_panna: '123' },

  // Week 4: 19/01/26 to 25/01/26
  { date: '2026-01-19', open_panna: '148', jodi: '36', close_panna: '259' },
  { date: '2026-01-20', open_panna: '113', jodi: '58', close_panna: '224' },
  { date: '2026-01-21', open_panna: '137', jodi: '17', close_panna: '124' },
  { date: '2026-01-22', open_panna: '457', jodi: '69', close_panna: '568' },
  { date: '2026-01-23', open_panna: '778', jodi: '28', close_panna: '189' },
  { date: '2026-01-24', open_panna: '222', jodi: '69', close_panna: '333' },
  { date: '2026-01-25', open_panna: '244', jodi: '03', close_panna: '355' },

  // Week 5: 26/01/26 to 01/02/26
  { date: '2026-01-26', open_panna: '678', jodi: '17', close_panna: '179' },
  { date: '2026-01-27', open_panna: '278', jodi: '75', close_panna: '113' },
  { date: '2026-01-28', open_panna: '227', jodi: '14', close_panna: '338' },
  { date: '2026-01-29', open_panna: '135', jodi: '92', close_panna: '246' },
  { date: '2026-01-30', open_panna: '267', jodi: '51', close_panna: '137' },
  { date: '2026-01-31', open_panna: '345', jodi: '25', close_panna: '456' },
  { date: '2026-02-01', open_panna: '227', jodi: '14', close_panna: '338' },

  // Week 6: 02/02/26 to 08/02/26
  { date: '2026-02-02', open_panna: '136', jodi: '03', close_panna: '247' },
  { date: '2026-02-03', open_panna: '349', jodi: '60', close_panna: '145' },
  { date: '2026-02-04', open_panna: '677', jodi: '06', close_panna: '178' },
  { date: '2026-02-05', open_panna: '278', jodi: '75', close_panna: '113' },
  { date: '2026-02-06', open_panna: '238', jodi: '36', close_panna: '349' },
  { date: '2026-02-07', open_panna: '468', jodi: '81', close_panna: '579' },
  { date: '2026-02-08', open_panna: '346', jodi: '36', close_panna: '457' },

  // Week 7: 09/02/26 to 15/02/26
  { date: '2026-02-09', open_panna: '179', jodi: '74', close_panna: '112' },
  { date: '2026-02-10', open_panna: '466', jodi: '69', close_panna: '577' },
  { date: '2026-02-11', open_panna: '278', jodi: '75', close_panna: '113' },
  { date: '2026-02-12', open_panna: '268', jodi: '69', close_panna: '379' },
  { date: '2026-02-13', open_panna: '445', jodi: '36', close_panna: '556' },
  { date: '2026-02-14', open_panna: '455', jodi: '47', close_panna: '566' },
  { date: '2026-02-15', open_panna: '167', jodi: '47', close_panna: '278' },

  // Week 8: 16/02/26 to 22/02/26
  { date: '2026-02-16', open_panna: '135', jodi: '92', close_panna: '246' },
  { date: '2026-02-17', open_panna: '238', jodi: '36', close_panna: '349' },
  { date: '2026-02-18', open_panna: '245', jodi: '14', close_panna: '356' },
  { date: '2026-02-19', open_panna: '256', jodi: '36', close_panna: '367' },
  { date: '2026-02-20', open_panna: '333', jodi: '92', close_panna: '444' },
  { date: '2026-02-21', open_panna: '125', jodi: '81', close_panna: '236' },
  { date: '2026-02-22', open_panna: '136', jodi: '03', close_panna: '247' },

  // Week 9: 23/02/26 to 01/03/26
  { date: '2026-02-23', open_panna: '125', jodi: '81', close_panna: '236' },
  { date: '2026-02-24', open_panna: '148', jodi: '36', close_panna: '259' },
  { date: '2026-02-25', open_panna: '236', jodi: '14', close_panna: '347' },
  { date: '2026-02-26', open_panna: '368', jodi: '72', close_panna: '147' },
  { date: '2026-02-27', open_panna: '456', jodi: '58', close_panna: '567' },
  { date: '2026-02-28', open_panna: '115', jodi: '70', close_panna: '226' },
  { date: '2026-03-01', open_panna: '246', jodi: '25', close_panna: '357' },

  // Week 10: 02/03/26 to 08/03/26
  { date: '2026-03-02', open_panna: '136', jodi: '03', close_panna: '247' },
  { date: '2026-03-03', open_panna: '778', jodi: '20', close_panna: '118' },
  { date: '2026-03-04', open_panna: '136', jodi: '03', close_panna: '247' },
  { date: '2026-03-05', open_panna: '236', jodi: '14', close_panna: '347' },
  { date: '2026-03-06', open_panna: '245', jodi: '14', close_panna: '356' },
  { date: '2026-03-07', open_panna: '457', jodi: '69', close_panna: '568' },
  { date: '2026-03-08', open_panna: '148', jodi: '38', close_panna: '125' },

  // Week 11: 09/03/26 to 15/03/26
  { date: '2026-03-09', open_panna: '236', jodi: '14', close_panna: '347' },
  { date: '2026-03-10', open_panna: '167', jodi: '40', close_panna: '127' },
  { date: '2026-03-11', open_panna: '333', jodi: '92', close_panna: '444' },
  { date: '2026-03-12', open_panna: '158', jodi: '47', close_panna: '269' },
  { date: '2026-03-13', open_panna: '267', jodi: '58', close_panna: '378' },
  { date: '2026-03-14', open_panna: '259', jodi: '60', close_panna: '136' },
  { date: '2026-03-15', open_panna: '457', jodi: '69', close_panna: '568' },

  // Week 12: 16/03/26 to 22/03/26
  { date: '2026-03-16', open_panna: '226', jodi: '03', close_panna: '337' },
  { date: '2026-03-17', open_panna: '478', jodi: '94', close_panna: '158' },
  { date: '2026-03-18', open_panna: '378', jodi: '81', close_panna: '489' },
  { date: '2026-03-19', open_panna: '345', jodi: '25', close_panna: '456' },
  { date: '2026-03-20', open_panna: '468', jodi: '83', close_panna: '157' },
  { date: '2026-03-21', open_panna: '356', jodi: '47', close_panna: '467' },
  { date: '2026-03-22', open_panna: '134', jodi: '81', close_panna: '245' },

  // Week 13: 23/03/26 to 29/03/26
  { date: '2026-03-23', open_panna: '259', jodi: '60', close_panna: '136' },
  { date: '2026-03-24', open_panna: '677', jodi: '06', close_panna: '178' },
  { date: '2026-03-25', open_panna: '457', jodi: '69', close_panna: '568' },
  { date: '2026-03-26', open_panna: '239', jodi: '48', close_panna: '134' },
  { date: '2026-03-27', open_panna: '113', jodi: '58', close_panna: '224' },
  { date: '2026-03-28', open_panna: '225', jodi: '92', close_panna: '345' },
  { date: '2026-03-29', open_panna: '446', jodi: '47', close_panna: '557' },

  // Week 14: 30/03/26 to 05/04/26
  { date: '2026-03-30', open_panna: '347', jodi: '47', close_panna: '458' },
  { date: '2026-03-31', open_panna: '557', jodi: '73', close_panna: '166' },
  { date: '2026-04-01', open_panna: '233', jodi: '81', close_panna: '344' },
  { date: '2026-04-02', open_panna: '115', jodi: '70', close_panna: '226' },
  { date: '2026-04-03', open_panna: '157', jodi: '36', close_panna: '268' },
  { date: '2026-04-04', open_panna: '256', jodi: '36', close_panna: '367' },
  { date: '2026-04-05', open_panna: '245', jodi: '14', close_panna: '356' },

  // Week 15: 06/04/26 to 12/04/26
  { date: '2026-04-06', open_panna: '267', jodi: '58', close_panna: '378' },
  { date: '2026-04-07', open_panna: '138', jodi: '27', close_panna: '124' },
  { date: '2026-04-08', open_panna: '257', jodi: '47', close_panna: '368' },
  { date: '2026-04-09', open_panna: '158', jodi: '47', close_panna: '269' },
  { date: '2026-04-10', open_panna: '122', jodi: '58', close_panna: '233' },
  { date: '2026-04-11', open_panna: '457', jodi: '69', close_panna: '568' },
  { date: '2026-04-12', open_panna: '456', jodi: '58', close_panna: '567' },

  // Week 16: 13/04/26 to 19/04/26
  { date: '2026-04-13', open_panna: '689', jodi: '39', close_panna: '117' },
  { date: '2026-04-14', open_panna: '156', jodi: '25', close_panna: '267' },
  { date: '2026-04-15', open_panna: '135', jodi: '92', close_panna: '246' },
  { date: '2026-04-16', open_panna: '255', jodi: '25', close_panna: '366' },
  { date: '2026-04-17', open_panna: '777', jodi: '17', close_panna: '188' },
  { date: '2026-04-18', open_panna: '678', jodi: '16', close_panna: '178' },
  { date: '2026-04-19', open_panna: '466', jodi: '69', close_panna: '577' },

  // Week 17: 20/04/26 to 26/04/26
  { date: '2026-04-20', open_panna: '778', jodi: '28', close_panna: '189' },
  { date: '2026-04-21', open_panna: '255', jodi: '25', close_panna: '366' },
  { date: '2026-04-22', open_panna: '347', jodi: '40', close_panna: '145' },
  { date: '2026-04-23', open_panna: '149', jodi: '48', close_panna: '125' },
  { date: '2026-04-24', open_panna: '578', jodi: '08', close_panna: '116' },
  { date: '2026-04-25', open_panna: '667', jodi: '92', close_panna: '778' },
  { date: '2026-04-26', open_panna: '467', jodi: '73', close_panna: '157' },

  // Week 18: 27/04/26 to 03/05/26
  { date: '2026-04-27', open_panna: '268', jodi: '69', close_panna: '379' },
  { date: '2026-04-28', open_panna: '146', jodi: '14', close_panna: '257' },
  { date: '2026-04-29', open_panna: '349', jodi: '60', close_panna: '145' },
  { date: '2026-04-30', open_panna: '348', jodi: '50', close_panna: '145' },
  { date: '2026-05-01', open_panna: '458', jodi: '72', close_panna: '156' },
  { date: '2026-05-02', open_panna: '247', jodi: '39', close_panna: '135' },
  { date: '2026-05-03', open_panna: '446', jodi: '47', close_panna: '557' },

  // Week 19: 04/05/26 to 10/05/26
  { date: '2026-05-04', open_panna: '255', jodi: '25', close_panna: '366' },
  { date: '2026-05-05', open_panna: '457', jodi: '69', close_panna: '568' },
  { date: '2026-05-06', open_panna: '118', jodi: '03', close_panna: '229' },
  { date: '2026-05-07', open_panna: '136', jodi: '03', close_panna: '247' },
  { date: '2026-05-08', open_panna: '448', jodi: '69', close_panna: '559' },
  { date: '2026-05-09', open_panna: '239', jodi: '40', close_panna: '145' },
  { date: '2026-05-10', open_panna: '355', jodi: '36', close_panna: '466' },

  // Week 20: 11/05/26 to 17/05/26
  { date: '2026-05-11', open_panna: '679', jodi: '26', close_panna: '178' },
  { date: '2026-05-12', open_panna: '139', jodi: '37', close_panna: '124' },
  { date: '2026-05-13', open_panna: '336', jodi: '25', close_panna: '447' },
  { date: '2026-05-14', open_panna: '166', jodi: '36', close_panna: '277' },
  { date: '2026-05-15', open_panna: '358', jodi: '61', close_panna: '146' },
  { date: '2026-05-16', open_panna: '234', jodi: '92', close_panna: '345' },
  { date: '2026-05-17', open_panna: '478', jodi: '95', close_panna: '159' },

  // Week 21: 18/05/26 to 24/05/26
  { date: '2026-05-18', open_panna: '346', jodi: '36', close_panna: '457' },
  { date: '2026-05-19', open_panna: '123', jodi: '69', close_panna: '234' },
  { date: '2026-05-20', open_panna: '124', jodi: '70', close_panna: '235' },
  { date: '2026-05-21', open_panna: '249', jodi: '59', close_panna: '135' },
  { date: '2026-05-22', open_panna: '268', jodi: '61', close_panna: '137' },
  { date: '2026-05-23', open_panna: '667', jodi: '95', close_panna: '177' },
  { date: '2026-05-24', open_panna: '334', jodi: '03', close_panna: '445' },

  // Week 22: 25/05/26 to 31/05/26
  { date: '2026-05-25', open_panna: '145', jodi: '03', close_panna: '256' },
  { date: '2026-05-26', open_panna: '457', jodi: '69', close_panna: '568' },
  { date: '2026-05-27', open_panna: '156', jodi: '25', close_panna: '267' },
  { date: '2026-05-28', open_panna: '246', jodi: '25', close_panna: '357' },
  { date: '2026-05-29', open_panna: '289', jodi: '95', close_panna: '113' },
  { date: '2026-05-30', open_panna: '355', jodi: '36', close_panna: '466' },
  { date: '2026-05-31', open_panna: '160', jodi: '70', close_panna: '226' },

  // Week 23: 01/06/26 to 07/06/26
  { date: '2026-06-01', open_panna: '468', jodi: '81', close_panna: '579' },
  { date: '2026-06-02', open_panna: '447', jodi: '58', close_panna: '558' },
  { date: '2026-06-03', open_panna: '248', jodi: '47', close_panna: '359' },
  { date: '2026-06-04', open_panna: '578', jodi: '03', close_panna: '689' },
  { date: '2026-06-05', open_panna: '458', jodi: '70', close_panna: '569' },
  { date: '2026-06-06', open_panna: '366', jodi: '58', close_panna: '477' },
  { date: '2026-06-07', open_panna: '115', jodi: '70', close_panna: '226' },

  // Week 24: 08/06/26 to 14/06/26
  { date: '2026-06-08', open_panna: '255', jodi: '25', close_panna: '366' },
  { date: '2026-06-09', open_panna: '469', jodi: '93', close_panna: '157' },
  { date: '2026-06-10', open_panna: '137', jodi: '14', close_panna: '248' },
  { date: '2026-06-11', open_panna: '579', jodi: '18', close_panna: '116' },
  { date: '2026-06-12', open_panna: '349', jodi: '60', close_panna: '145' },
  { date: '2026-06-13', open_panna: '136', jodi: '03', close_panna: '247' },
  { date: '2026-06-14', open_panna: '388', jodi: '94', close_panna: '149' },

  // Week 25: 15/06/26 to 21/06/26
  { date: '2026-06-15', open_panna: '346', jodi: '36', close_panna: '457' },
  { date: '2026-06-16', open_panna: '469', jodi: '93', close_panna: '157' },
  { date: '2026-06-17', open_panna: '239', jodi: '48', close_panna: '134' },
  { date: '2026-06-18', open_panna: '167', jodi: '47', close_panna: '278' },
  { date: '2026-06-19', open_panna: '347', jodi: '40', close_panna: '145' },
  { date: '2026-06-20', open_panna: '278', jodi: '73', close_panna: '157' },
  { date: '2026-06-21', open_panna: '134', jodi: '81', close_panna: '245' },

  // Week 26: 22/06/26 to 28/06/26
  { date: '2026-06-22', open_panna: '466', jodi: '69', close_panna: '577' },
  { date: '2026-06-23', open_panna: '228', jodi: '27', close_panna: '133' },
  { date: '2026-06-24', open_panna: '144', jodi: '92', close_panna: '255' },
  { date: '2026-06-25', open_panna: '137', jodi: '14', close_panna: '248' },
  { date: '2026-06-26', open_panna: '166', jodi: '36', close_panna: '277' },
  { date: '2026-06-27', open_panna: '127', jodi: '03', close_panna: '238' },
  { date: '2026-06-28', open_panna: '168', jodi: '50', close_panna: '127' },

  // Week 27: 29/06/26 to 05/07/26
  { date: '2026-06-29', open_panna: '456', jodi: '58', close_panna: '567' },
  { date: '2026-06-30', open_panna: '129', jodi: '26', close_panna: '123' },
  { date: '2026-07-01', open_panna: '146', jodi: '14', close_panna: '257' },
  { date: '2026-07-02', open_panna: '156', jodi: '25', close_panna: '267' },
  { date: '2026-07-03', open_panna: '235', jodi: '03', close_panna: '346' },
  { date: '2026-07-04', open_panna: '469', jodi: '93', close_panna: '157' },
  { date: '2026-07-05', open_panna: '155', jodi: '14', close_panna: '347' },

  // Week 28: 06/07/26 to 12/07/26
  { date: '2026-07-06', open_panna: '148', jodi: '38', close_panna: '125' },
  { date: '2026-07-07', open_panna: '669', jodi: '15', close_panna: '177' },
  { date: '2026-07-08', open_panna: '567', jodi: '81', close_panna: '678' },
  { date: '2026-07-09', open_panna: '237', jodi: '25', close_panna: '348' },
  { date: '2026-07-10', open_panna: '147', jodi: '25', close_panna: '258' },
  { date: '2026-07-11', open_panna: '223', jodi: '70', close_panna: '334' },
  { date: '2026-07-12', open_panna: '368', jodi: '72', close_panna: '147' },

  // Week 29: 13/07/26 to 19/07/26
  { date: '2026-07-13', open_panna: '269', jodi: '71', close_panna: '137' },
  { date: '2026-07-14', open_panna: '366', jodi: '58', close_panna: '477' },
  { date: '2026-07-15', open_panna: '155', jodi: '14', close_panna: '266' },
  { date: '2026-07-16', open_panna: '277', jodi: '62', close_panna: '138' },
  { date: '2026-07-17', open_panna: '556', jodi: '69', close_panna: '667' },
  { date: '2026-07-18', open_panna: '456', jodi: '58', close_panna: '567' },
  { date: '2026-07-19', open_panna: '189', jodi: '84', close_panna: '112' },

  // Week 30: 20/07/26 to 26/07/26
  { date: '2026-07-20', open_panna: '567', jodi: '81', close_panna: '678' },
  { date: '2026-07-21', open_panna: '267', jodi: '58', close_panna: '378' },
  { date: '2026-07-22', open_panna: '166', jodi: '36', close_panna: '277' },
  { date: '2026-07-23', open_panna: '136', jodi: '03', close_panna: '247' },
  { date: '2026-07-24', open_panna: '668', jodi: '03', close_panna: '779' },
  { date: '2026-07-25', open_panna: '378', jodi: '86', close_panna: '114' },
  { date: '2026-07-26', open_panna: '235', jodi: '03', close_panna: '346' },

  // Week 31: 27/07/26 to 02/08/26
  { date: '2026-07-27', open_panna: '457', jodi: '62', close_panna: '156' },
  { date: '2026-07-28', open_panna: '135', jodi: '92', close_panna: '246' },
  { date: '2026-07-29', open_panna: '157', jodi: '39', close_panna: '126' },
  { date: '2026-07-30', open_panna: '346', jodi: '36', close_panna: '457' },
  { date: '2026-07-31', open_panna: '678', jodi: '19', close_panna: '117' },
  { date: '2026-08-01', open_panna: '135', jodi: '92', close_panna: '246' },
  { date: '2026-08-02', open_panna: '567', jodi: '84', close_panna: '167' },

  // Week 32: 03/08/26 to 09/08/26
  { date: '2026-08-03', open_panna: '178', jodi: '69', close_panna: '289' },
  { date: '2026-08-04', open_panna: '244', jodi: '03', close_panna: '355' },
  { date: '2026-08-05', open_panna: '457', jodi: '62', close_panna: '156' },
  { date: '2026-08-06', open_panna: '167', jodi: '40', close_panna: '127' },
  { date: '2026-08-07', open_panna: '288', jodi: '83', close_panna: '139' },
  { date: '2026-08-08', open_panna: '667', jodi: '92', close_panna: '778' },
  { date: '2026-08-09', open_panna: '457', jodi: '69', close_panna: '568' },

  // Week 33: 10/08/26 to 16/08/26
  { date: '2026-08-10', open_panna: '247', jodi: '39', close_panna: '135' },
  { date: '2026-08-11', open_panna: '134', jodi: '81', close_panna: '245' },
  { date: '2026-08-12', open_panna: '346', jodi: '38', close_panna: '567' },
  { date: '2026-08-13', open_panna: '670', jodi: '37', close_panna: '278' },
  { date: '2026-08-14', open_panna: '688', jodi: '26', close_panna: '114' },

  // Week 34: 17/08/26 to 23/08/26
  { date: '2026-08-17', open_panna: '157', jodi: '33', close_panna: '689' },
  { date: '2026-08-18', open_panna: '255', jodi: '20', close_panna: '578' },
  { date: '2026-08-19', open_panna: '278', jodi: '73', close_panna: '247' },
  { date: '2026-08-20', open_panna: '170', jodi: '88', close_panna: '369' },
  { date: '2026-08-21', open_panna: '234', jodi: '99', close_panna: '135' },
  { date: '2026-08-22', open_panna: '689', jodi: '31', close_panna: '128' },
  { date: '2026-08-23', open_panna: '689', jodi: '31', close_panna: '128' },

  // Week 35: 24/08/26 to 30/08/26
  { date: '2026-08-24', open_panna: '668', jodi: '07', close_panna: '449' },
  { date: '2026-08-25', open_panna: '470', jodi: '17', close_panna: '179' },
  { date: '2026-08-26', open_panna: '247', jodi: '33', close_panna: '490' },
  { date: '2026-08-27', open_panna: '568', jodi: '92', close_panna: '345' },
  { date: '2026-08-28', open_panna: '247', jodi: '32', close_panna: '480' },
  { date: '2026-08-29', open_panna: '168', jodi: '50', close_panna: '145' },
  { date: '2026-08-30', open_panna: '168', jodi: '50', close_panna: '145' },

  // Week 36: 31/08/26 to 06/09/26
  { date: '2026-08-31', open_panna: '600', jodi: '69', close_panna: '360' },
  { date: '2026-09-01', open_panna: '190', jodi: '05', close_panna: '249' },
  { date: '2026-09-02', open_panna: '579', jodi: '18', close_panna: '567' },
  { date: '2026-09-03', open_panna: '899', jodi: '65', close_panna: '690' },
  { date: '2026-09-04', open_panna: '223', jodi: '70', close_panna: '244' },
  { date: '2026-09-05', open_panna: '150', jodi: '63', close_panna: '148' },
  { date: '2026-09-06', open_panna: '150', jodi: '63', close_panna: '148' },

  // Week 37: 07/09/26 to 13/09/26
  { date: '2026-09-07', open_panna: '450', jodi: '96', close_panna: '114' },
  { date: '2026-09-08', open_panna: '359', jodi: '76', close_panna: '169' },
  { date: '2026-09-09', open_panna: '589', jodi: '27', close_panna: '188' },
  { date: '2026-09-10', open_panna: '579', jodi: '15', close_panna: '113' },
  { date: '2026-09-11', open_panna: '780', jodi: '59', close_panna: '289' },
  { date: '2026-09-12', open_panna: '560', jodi: '15', close_panna: '249' },
  { date: '2026-09-13', open_panna: '560', jodi: '15', close_panna: '249' },

  // Week 38: 14/09/26 to 20/09/26
  { date: '2026-09-14', open_panna: '299', jodi: '00', close_panna: '136' },
  { date: '2026-09-15', open_panna: '348', jodi: '58', close_panna: '800' },
  { date: '2026-09-16', open_panna: '159', jodi: '50', close_panna: '235' },
  { date: '2026-09-17', open_panna: '447', jodi: '58', close_panna: '233' },
  { date: '2026-09-18', open_panna: '700', jodi: '73', close_panna: '238' },
  { date: '2026-09-19', open_panna: '266', jodi: '43', close_panna: '247' },
  { date: '2026-09-20', open_panna: '266', jodi: '43', close_panna: '247' },

  // Week 39: 21/09/26 to 27/09/26
  { date: '2026-09-21', open_panna: '679', jodi: '24', close_panna: '455' },
  { date: '2026-09-22', open_panna: '169', jodi: '65', close_panna: '140' },
  { date: '2026-09-23', open_panna: '489', jodi: '11', close_panna: '146' },
  { date: '2026-09-24', open_panna: '235', jodi: '05', close_panna: '140' },
  { date: '2026-09-25', open_panna: '156', jodi: '27', close_panna: '133' },
  { date: '2026-09-26', open_panna: '290', jodi: '16', close_panna: '114' },
  { date: '2026-09-27', open_panna: '290', jodi: '16', close_panna: '114' },

  // Week 40: 28/09/26 to 04/10/26
  { date: '2026-09-28', open_panna: '560', jodi: '17', close_panna: '700' },
  { date: '2026-09-29', open_panna: '147', jodi: '22', close_panna: '679' },
  { date: '2026-09-30', open_panna: '477', jodi: '88', close_panna: '369' },
  { date: '2026-10-01', open_panna: '399', jodi: '18', close_panna: '567' },
  { date: '2026-10-02', open_panna: '378', jodi: '84', close_panna: '347' },
  { date: '2026-10-03', open_panna: '234', jodi: '98', close_panna: '350' },
  { date: '2026-10-04', open_panna: '234', jodi: '98', close_panna: '350' },

  // Week 41: 05/10/26 to 11/10/26
  { date: '2026-10-05', open_panna: '678', jodi: '16', close_panna: '457' },
  { date: '2026-10-06', open_panna: '167', jodi: '47', close_panna: '115' },
  { date: '2026-10-07', open_panna: '456', jodi: '54', close_panna: '130' },
  { date: '2026-10-08', open_panna: '258', jodi: '56', close_panna: '150' },
  { date: '2026-10-09', open_panna: '490', jodi: '39', close_panna: '270' },
  { date: '2026-10-10', open_panna: '359', jodi: '78', close_panna: '567' },
  { date: '2026-10-11', open_panna: '359', jodi: '78', close_panna: '567' },

  // Week 42: 12/10/26 to 18/10/26
  { date: '2026-10-12', open_panna: '159', jodi: '55', close_panna: '690' },
  { date: '2026-10-13', open_panna: '148', jodi: '34', close_panna: '220' },
  { date: '2026-10-14', open_panna: '234', jodi: '91', close_panna: '335' },
  { date: '2026-10-15', open_panna: '390', jodi: '26', close_panna: '466' },
  { date: '2026-10-16', open_panna: '227', jodi: '18', close_panna: '468' },
  { date: '2026-10-17', open_panna: '250', jodi: '77', close_panna: '359' },
  { date: '2026-10-18', open_panna: '250', jodi: '77', close_panna: '359' },

  // Week 43: 19/10/26 to 25/10/26
  { date: '2026-10-19', open_panna: '159', jodi: '58', close_panna: '170' },
  { date: '2026-10-20', open_panna: '399', jodi: '16', close_panna: '277' },
  { date: '2026-10-21', open_panna: '135', jodi: '95', close_panna: '140' },
  { date: '2026-10-22', open_panna: '245', jodi: '12', close_panna: '129' },
  { date: '2026-10-23', open_panna: '359', jodi: '73', close_panna: '247' },
  { date: '2026-10-24', open_panna: '289', jodi: '91', close_panna: '146' },
  { date: '2026-10-25', open_panna: '289', jodi: '91', close_panna: '146' },

  // Week 44: 26/10/26 to 01/11/26
  { date: '2026-10-26', open_panna: '259', jodi: '68', close_panna: '170' },
  { date: '2026-10-27', open_panna: '358', jodi: '63', close_panna: '238' },
  { date: '2026-10-28', open_panna: '178', jodi: '64', close_panna: '130' },
  { date: '2026-10-29', open_panna: '130', jodi: '48', close_panna: '558' },
  { date: '2026-10-30', open_panna: '779', jodi: '34', close_panna: '149' },
  { date: '2026-10-31', open_panna: '590', jodi: '40', close_panna: '127' },
  { date: '2026-11-01', open_panna: '590', jodi: '40', close_panna: '127' },

  // Week 45: 02/11/26 to 08/11/26
  { date: '2026-11-02', open_panna: '789', jodi: '46', close_panna: '150' },
  { date: '2026-11-03', open_panna: '678', jodi: '17', close_panna: '124' },
  { date: '2026-11-04', open_panna: '278', jodi: '74', close_panna: '789' },
  { date: '2026-11-05', open_panna: '390', jodi: '24', close_panna: '257' },

  // Week 47: 16/11/26 to 22/11/26
  { date: '2026-11-16', open_panna: '359', jodi: '78', close_panna: '350' },
  { date: '2026-11-17', open_panna: '135', jodi: '92', close_panna: '147' },
  { date: '2026-11-18', open_panna: '256', jodi: '30', close_panna: '145' },
  { date: '2026-11-19', open_panna: '289', jodi: '92', close_panna: '679' },
  { date: '2026-11-20', open_panna: '150', jodi: '69', close_panna: '568' },
  { date: '2026-11-21', open_panna: '358', jodi: '65', close_panna: '267' },
  { date: '2026-11-22', open_panna: '358', jodi: '65', close_panna: '267' },

  // Week 48: 23/11/26 to 29/11/26
  { date: '2026-11-23', open_panna: '250', jodi: '79', close_panna: '360' },
  { date: '2026-11-24', open_panna: '337', jodi: '39', close_panna: '450' },
  { date: '2026-11-25', open_panna: '358', jodi: '67', close_panna: '458' },
  { date: '2026-11-26', open_panna: '133', jodi: '71', close_panna: '579' },
  { date: '2026-11-27', open_panna: '160', jodi: '74', close_panna: '149' },
  { date: '2026-11-28', open_panna: '567', jodi: '80', close_panna: '460' },
  { date: '2026-11-29', open_panna: '567', jodi: '80', close_panna: '460' },

  // Week 49: 30/11/26 to 06/12/26
  { date: '2026-11-30', open_panna: '500', jodi: '56', close_panna: '880' },
  { date: '2026-12-01', open_panna: '790', jodi: '63', close_panna: '445' },
  { date: '2026-12-02', open_panna: '290', jodi: '11', close_panna: '137' },
  { date: '2026-12-03', open_panna: '789', jodi: '45', close_panna: '258' },
  { date: '2026-12-04', open_panna: '599', jodi: '37', close_panna: '467' },
  { date: '2026-12-05', open_panna: '170', jodi: '82', close_panna: '589' },
  { date: '2026-12-06', open_panna: '170', jodi: '82', close_panna: '589' },

  // Week 50: 07/12/26 to 13/12/26
  { date: '2026-12-07', open_panna: '148', jodi: '31', close_panna: '344' },
  { date: '2026-12-08', open_panna: '150', jodi: '67', close_panna: '377' },
  { date: '2026-12-09', open_panna: '280', jodi: '01', close_panna: '560' },
  { date: '2026-12-10', open_panna: '340', jodi: '77', close_panna: '179' },
  { date: '2026-12-11', open_panna: '467', jodi: '74', close_panna: '239' },
  { date: '2026-12-12', open_panna: '367', jodi: '66', close_panna: '790' },
  { date: '2026-12-13', open_panna: '367', jodi: '66', close_panna: '790' },

  // Week 51: 14/12/26 to 16/12/26
  { date: '2026-12-14', open_panna: '358', jodi: '62', close_panna: '110' },
  { date: '2026-12-15', open_panna: '447', jodi: '50', close_panna: '145' },
  { date: '2026-12-16', open_panna: '468', jodi: '84', close_panna: '789' },
];
