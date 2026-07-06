document.addEventListener('DOMContentLoaded', () => {
  // ==========================================
  // 1. NAVIGATION & THEME SYSTEM
  // ==========================================
  const tabs = document.querySelectorAll('.nav-tab');
  const sections = document.querySelectorAll('.calc-section');
  const themeToggle = document.getElementById('theme-toggle');
  const body = document.body;

  // Active Tab Toggle
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));

      tab.classList.add('active');
      const target = tab.getAttribute('data-target');
      const activeSection = document.getElementById(target);
      activeSection.classList.add('active');

      // Run default initialization if needed per tab
      if (target === 'tab-unit') {
        initUnitConverter();
      }
    });
  });

  // Dark/Light Theme Switcher
  const savedTheme = localStorage.getItem('theme') || 'dark-theme';
  body.className = savedTheme;

  themeToggle.addEventListener('click', () => {
    if (body.classList.contains('dark-theme')) {
      body.classList.replace('dark-theme', 'light-theme');
      localStorage.setItem('theme', 'light-theme');
    } else {
      body.classList.replace('light-theme', 'dark-theme');
      localStorage.setItem('theme', 'dark-theme');
    }
  });


  // ==========================================
  // Helper: Number Formatter
  // ==========================================
  function formatNumber(num) {
    if (isNaN(num) || num === null) return '0';
    return Number(num).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }


  // ==========================================
  // 2. STANDARD CALCULATOR LOGIC
  // ==========================================
  const formulaDisplay = document.getElementById('formula-display');
  const inputDisplay = document.getElementById('input-display');
  const keys = document.querySelectorAll('.keypad .btn');
  const historyItems = document.getElementById('history-items');
  const clearHistoryBtn = document.getElementById('clear-history');

  let currentInput = '0';
  let equation = '';
  let lastPressed = '';
  let calculatorHistory = JSON.parse(localStorage.getItem('calc-history')) || [];

  // Update calculator displays
  function updateDisplays() {
    inputDisplay.textContent = currentInput;
    formulaDisplay.textContent = equation;
    // Auto scale down font size if numbers get too long
    if (currentInput.length > 12) {
      inputDisplay.style.fontSize = '26px';
    } else if (currentInput.length > 8) {
      inputDisplay.style.fontSize = '32px';
    } else {
      inputDisplay.style.fontSize = '38px';
    }
  }

  // Load and render history
  function renderHistory() {
    if (calculatorHistory.length === 0) {
      historyItems.innerHTML = '<div class="no-history">저장된 기록이 없습니다.</div>';
      return;
    }

    historyItems.innerHTML = calculatorHistory.map((item, idx) => `
      <div class="history-item" data-idx="${idx}">
        <div class="hist-expr">${item.expr} =</div>
        <div class="hist-res">${formatNumber(item.res)}</div>
      </div>
    `).join('');

    // Restore formula/input when clicking a history item
    document.querySelectorAll('.history-item').forEach(item => {
      item.addEventListener('click', () => {
        const idx = item.getAttribute('data-idx');
        const record = calculatorHistory[idx];
        currentInput = String(record.res);
        equation = record.expr;
        updateDisplays();
      });
    });
  }

  // Add standard calculator operation handler
  keys.forEach(key => {
    key.addEventListener('click', () => {
      const keyType = key.classList.contains('btn-num') ? 'number' : 
                      key.classList.contains('btn-op') ? 'operator' : 'action';
      const keyValue = key.textContent;
      const keyData = key.getAttribute('data-key');

      // AC (Clear)
      if (keyData === 'clear') {
        currentInput = '0';
        equation = '';
        lastPressed = '';
      } 
      // Backspace
      else if (keyData === 'backspace') {
        if (currentInput.length > 1) {
          currentInput = currentInput.slice(0, -1);
        } else {
          currentInput = '0';
        }
      } 
      // Percent
      else if (keyData === 'percent') {
        currentInput = String(parseFloat(currentInput) / 100);
      }
      // Equal
      else if (keyData === 'equal') {
        if (equation !== '' && lastPressed !== 'equal') {
          let mathEquation = equation + ' ' + currentInput;
          // Replace visual operator symbols with standard math symbols
          let parsedEquation = mathEquation.replace(/÷/g, '/').replace(/×/g, '*');
          try {
            // Safe evaluation using Function
            let result = new Function(`return ${parsedEquation}`)();
            if (result === Infinity || isNaN(result)) {
              currentInput = '오류';
            } else {
              currentInput = String(result);
              // Save to history
              calculatorHistory.unshift({ expr: mathEquation, res: result });
              if (calculatorHistory.length > 20) calculatorHistory.pop();
              localStorage.setItem('calc-history', JSON.stringify(calculatorHistory));
              renderHistory();
            }
          } catch (e) {
            currentInput = '오류';
          }
          equation = '';
          lastPressed = 'equal';
        }
      }
      // Operators (+, -, *, /)
      else if (keyType === 'operator') {
        let opSymbol = keyValue;
        if (lastPressed === 'operator') {
          // Replace last operator
          equation = equation.slice(0, -2) + ' ' + opSymbol;
        } else {
          equation = equation === '' ? currentInput + ' ' + opSymbol : equation + ' ' + currentInput + ' ' + opSymbol;
        }
        currentInput = '0';
        lastPressed = 'operator';
      }
      // Numbers and dot
      else {
        if (currentInput === '0' || lastPressed === 'equal') {
          currentInput = keyValue === '.' ? '0.' : keyValue;
        } else {
          if (keyValue === '.' && currentInput.includes('.')) return; // Prevent double dots
          currentInput += keyValue;
        }
        lastPressed = 'number';
      }

      updateDisplays();
    });
  });

  clearHistoryBtn.addEventListener('click', () => {
    calculatorHistory = [];
    localStorage.removeItem('calc-history');
    renderHistory();
  });

  // Init calculator history
  renderHistory();


  // ==========================================
  // 3. SPLIT BILL / TIP CALCULATOR LOGIC
  // ==========================================
  const splitTotalInput = document.getElementById('split-total');
  const splitPeopleInput = document.getElementById('split-people');
  const splitTipPercentInput = document.getElementById('split-tip-percent');
  const splitExtraInput = document.getElementById('split-extra');

  const splitResTotal = document.getElementById('split-res-total');
  const splitResPerPerson = document.getElementById('split-res-per-person');
  const splitResFood = document.getElementById('split-res-food');
  const splitResTip = document.getElementById('split-res-tip');

  function calculateSplitBill() {
    const totalAmount = parseFloat(splitTotalInput.value) || 0;
    const numPeople = parseInt(splitPeopleInput.value) || 1;
    const tipPercent = parseFloat(splitTipPercentInput.value) || 0;
    const extraAmount = parseFloat(splitExtraInput.value) || 0;

    const tipAmount = totalAmount * (tipPercent / 100);
    const overallTotal = totalAmount + tipAmount + extraAmount;
    const perPerson = overallTotal / (numPeople > 0 ? numPeople : 1);

    splitResFood.textContent = formatNumber(totalAmount) + ' 원';
    splitResTip.textContent = formatNumber(tipAmount) + ' 원';
    splitResTotal.textContent = formatNumber(overallTotal) + ' 원';
    splitResPerPerson.textContent = formatNumber(Math.round(perPerson)) + ' 원';
  }

  // Watch chip selectors for split tip
  document.querySelectorAll('#tab-split .btn-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#tab-split .btn-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      splitTipPercentInput.value = chip.getAttribute('data-val');
      calculateSplitBill();
    });
  });

  [splitTotalInput, splitPeopleInput, splitTipPercentInput, splitExtraInput].forEach(el => {
    el.addEventListener('input', () => {
      // Remove chip active class if manual tip entry changes
      if (el === splitTipPercentInput) {
        document.querySelectorAll('#tab-split .btn-chip').forEach(c => c.classList.remove('active'));
      }
      calculateSplitBill();
    });
  });


  // ==========================================
  // 4. UNIT CONVERTER LOGIC
  // ==========================================
  const unitTypeChips = document.querySelectorAll('.unit-type-selector .btn-chip');
  const unitFromSelect = document.getElementById('unit-from-select');
  const unitToSelect = document.getElementById('unit-to-select');
  const unitFromVal = document.getElementById('unit-from-val');
  const unitToVal = document.getElementById('unit-to-val');

  const unitData = {
    length: {
      label: '길이',
      units: {
        'mm': 0.001,
        'cm': 0.01,
        'm': 1,
        'km': 1000,
        'in': 0.0254,
        'ft': 0.3048,
        'yd': 0.9144,
        'mile': 1609.344,
        '자': 0.30303,
        '평(길이)': 1.81818
      }
    },
    weight: {
      label: '무게',
      units: {
        'mg': 0.000001,
        'g': 0.001,
        'kg': 1,
        'ton': 1000,
        'oz': 0.0283495,
        'lb': 0.453592,
        '돈': 0.00375,
        '근': 0.6,
        '관': 3.75
      }
    },
    area: {
      label: '넓이',
      units: {
        'm²': 1,
        'km²': 1000000,
        'ft²': 0.092903,
        'yd²': 0.836127,
        '아르(a)': 100,
        '헥타르(ha)': 10000,
        '평': 3.305785,
        '에이커(ac)': 4046.856
      }
    },
    temperature: {
      label: '온도',
      units: {
        '°C': 'C',
        '°F': 'F',
        'K': 'K'
      }
    }
  };

  let currentUnitType = 'length';

  function initUnitConverter() {
    const data = unitData[currentUnitType];
    
    // Save selections if possible
    const prevFrom = unitFromSelect.value;
    const prevTo = unitToSelect.value;

    unitFromSelect.innerHTML = '';
    unitToSelect.innerHTML = '';

    Object.keys(data.units).forEach((unitKey, idx) => {
      const option1 = new Option(unitKey, unitKey);
      const option2 = new Option(unitKey, unitKey);
      unitFromSelect.add(option1);
      unitToSelect.add(option2);
    });

    // Default select indices
    if (Object.keys(data.units).length > 1) {
      unitFromSelect.selectedIndex = 2; // e.g. m, kg, m²
      unitToSelect.selectedIndex = 6;   // e.g. yd, lb, 평
    }

    performUnitConversion();
  }

  function performUnitConversion() {
    const fromVal = parseFloat(unitFromVal.value);
    if (isNaN(fromVal)) {
      unitToVal.value = '';
      return;
    }

    const fromUnit = unitFromSelect.value;
    const toUnit = unitToSelect.value;
    
    if (fromUnit === toUnit) {
      unitToVal.value = fromVal;
      return;
    }

    if (currentUnitType === 'temperature') {
      // Temperature conversion is formulaic
      let tempInC;
      if (fromUnit === '°C') tempInC = fromVal;
      else if (fromUnit === '°F') tempInC = (fromVal - 32) * 5 / 9;
      else if (fromUnit === 'K') tempInC = fromVal - 273.15;

      let result;
      if (toUnit === '°C') result = tempInC;
      else if (toUnit === '°F') result = tempInC * 9 / 5 + 32;
      else if (toUnit === 'K') result = tempInC + 273.15;

      unitToVal.value = Number(result.toFixed(4));
    } else {
      // Linear conversions
      const rates = unitData[currentUnitType].units;
      const baseVal = fromVal * rates[fromUnit]; // convert to baseline
      const result = baseVal / rates[toUnit];     // convert from baseline
      
      // Handle precision
      if (result % 1 === 0) {
        unitToVal.value = result;
      } else {
        unitToVal.value = Number(result.toFixed(6));
      }
    }
  }

  unitTypeChips.forEach(chip => {
    chip.addEventListener('click', () => {
      unitTypeChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentUnitType = chip.getAttribute('data-unit-type');
      initUnitConverter();
    });
  });

  unitFromVal.addEventListener('input', performUnitConversion);
  unitFromSelect.addEventListener('change', performUnitConversion);
  unitToSelect.addEventListener('change', performUnitConversion);

  // Initialize once
  initUnitConverter();


  // ==========================================
  // 5. BMI CALCULATOR LOGIC
  // ==========================================
  const bmiHeight = document.getElementById('bmi-height');
  const bmiWeight = document.getElementById('bmi-weight');
  const bmiVal = document.getElementById('bmi-value');
  const bmiVerdict = document.getElementById('bmi-verdict');
  const bmiTips = document.getElementById('bmi-tips');
  const bmiPointer = document.getElementById('bmi-pointer');
  const btnCalcBmi = document.getElementById('btn-calc-bmi');

  btnCalcBmi.addEventListener('click', () => {
    const h = parseFloat(bmiHeight.value) / 100; // in meters
    const w = parseFloat(bmiWeight.value);

    if (!h || !w || h <= 0 || w <= 0) {
      alert('키와 몸무게를 정확히 입력해 주세요.');
      return;
    }

    const bmi = w / (h * h);
    bmiVal.textContent = bmi.toFixed(1);

    // Korean standard thresholds:
    // Underweight: < 18.5
    // Normal: 18.5 - 22.9
    // Overweight: 23 - 24.9
    // Obese: 25+
    let verdict = '';
    let tips = '';
    let pointerPercent = 50;

    if (bmi < 18.5) {
      verdict = '저체중';
      tips = '체중 조절을 위한 규칙적인 식사와 단백질 섭취가 필요합니다. 가벼운 근력 운동을 추천드려요.';
      pointerPercent = 12.5; // mid of 0-25
      bmiVal.style.color = '#3b82f6';
    } else if (bmi >= 18.5 && bmi < 23) {
      verdict = '정상 체중';
      tips = '아주 건강한 상태입니다! 꾸준한 균형 잡힌 식단과 유산소/근력 운동으로 유지해 보세요.';
      pointerPercent = 37.5; // mid of 25-50
      bmiVal.style.color = '#10b981';
    } else if (bmi >= 23 && bmi < 25) {
      verdict = '과체중';
      tips = '식사량을 조금 제어하고 활동량을 늘리는 것이 좋습니다. 유산소 운동 비중을 늘려 보세요.';
      pointerPercent = 62.5; // mid of 50-75
      bmiVal.style.color = '#f59e0b';
    } else {
      verdict = '비만';
      tips = '고혈압, 당뇨 등 성인병 예방을 위해 건강 관리가 필요합니다. 전문의 상담 또는 저칼로리 식단과 규칙적 유산소 운동을 권장합니다.';
      pointerPercent = 87.5; // mid of 75-100
      bmiVal.style.color = '#ef4444';
    }

    bmiVerdict.textContent = verdict;
    bmiTips.textContent = tips;
    
    // Animate Gauge pointer
    bmiPointer.style.left = `${pointerPercent}%`;
  });


  // ==========================================
  // 6. DATE & D-DAY CALCULATOR LOGIC
  // ==========================================
  const dateModeChips = document.querySelectorAll('.date-modes .btn-chip');
  const boxBetween = document.getElementById('date-mode-between-box');
  const boxAddSub = document.getElementById('date-mode-addsub-box');

  const dateStart = document.getElementById('date-start');
  const dateEnd = document.getElementById('date-end');
  const btnCalcBetween = document.getElementById('btn-calc-date-between');
  const dateBetweenRes = document.getElementById('date-between-res');
  const dateBetweenDetail = document.getElementById('date-between-detail');

  const dateBase = document.getElementById('date-base');
  const dateOffset = document.getElementById('date-offset');
  const btnCalcOffset = document.getElementById('btn-calc-date-offset');
  const dateOffsetRes = document.getElementById('date-offset-res');
  const dateOffsetDetail = document.getElementById('date-offset-detail');

  // Set default dates to today
  const todayStr = new Date().toISOString().split('T')[0];
  dateStart.value = todayStr;
  dateEnd.value = todayStr;
  dateBase.value = todayStr;

  // Toggle sub-modes
  dateModeChips.forEach(chip => {
    chip.addEventListener('click', () => {
      dateModeChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const mode = chip.getAttribute('data-date-mode');
      if (mode === 'between') {
        boxBetween.classList.remove('hidden');
        boxAddSub.classList.add('hidden');
      } else {
        boxBetween.classList.add('hidden');
        boxAddSub.classList.remove('hidden');
      }
    });
  });

  // Calculate Date Between
  btnCalcBetween.addEventListener('click', () => {
    const start = new Date(dateStart.value);
    const end = new Date(dateEnd.value);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      alert('올바른 날짜를 선택해 주세요.');
      return;
    }

    const diffTime = end - start;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    let resultText = '';
    if (diffDays === 0) {
      resultText = 'D-Day (오늘)';
    } else if (diffDays > 0) {
      resultText = `D-${diffDays}`;
    } else {
      resultText = `D+${Math.abs(diffDays)}`;
    }

    dateBetweenRes.textContent = resultText;
    dateBetweenDetail.innerHTML = `
      시작일로부터 <strong>${Math.abs(diffDays)}일</strong> 경과했습니다.<br>
      (시작일 당일 포함 시 <strong>${Math.abs(diffDays) + 1}일</strong>째 되는 날)
    `;
  });

  // Calculate Date Offset
  btnCalcOffset.addEventListener('click', () => {
    const base = new Date(dateBase.value);
    const offset = parseInt(dateOffset.value);

    if (isNaN(base.getTime()) || isNaN(offset)) {
      alert('기준일과 계산할 날짜(일수)를 제대로 입력해 주세요.');
      return;
    }

    const targetDate = new Date(base);
    targetDate.setDate(base.getDate() + offset);

    const year = targetDate.getFullYear();
    const month = String(targetDate.getMonth() + 1).padStart(2, '0');
    const date = String(targetDate.getDate()).padStart(2, '0');
    
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    const dayOfWeek = dayNames[targetDate.getDay()];

    dateOffsetRes.textContent = `${year}년 ${month}월 ${date}일`;
    dateOffsetDetail.textContent = `기준일로부터 ${offset >= 0 ? `${offset}일 후` : `${Math.abs(offset)}일 전`}는 ${dayOfWeek}요일입니다.`;
  });


  // ==========================================
  // 7. SAVINGS & INTEREST CALCULATOR LOGIC
  // ==========================================
  const btnSavingDeposit = document.getElementById('btn-saving-deposit');
  const btnSavingInstallment = document.getElementById('btn-saving-installment');
  const principalLabel = document.getElementById('principal-label');
  const savingPrincipal = document.getElementById('saving-principal');
  const savingPeriod = document.getElementById('saving-period');
  const savingPeriodType = document.getElementById('saving-period-type');
  const savingRate = document.getElementById('saving-rate');
  const savingMethod = document.getElementById('saving-method');
  const savingTax = document.getElementById('saving-tax');
  const prefTaxWrapper = document.getElementById('pref-tax-wrapper');
  const savingPrefRate = document.getElementById('saving-pref-rate');
  const btnCalcSavings = document.getElementById('btn-calc-savings');

  const resPrincipal = document.getElementById('saving-res-principal');
  const resPretax = document.getElementById('saving-res-pretax');
  const resTax = document.getElementById('saving-res-tax');
  const resTotal = document.getElementById('saving-res-total');

  let currentProduct = 'deposit'; // deposit or installment

  btnSavingDeposit.addEventListener('click', () => {
    btnSavingDeposit.classList.add('active');
    btnSavingInstallment.classList.remove('active');
    principalLabel.innerHTML = '<i class="fa-solid fa-won-sign"></i> 거치 원금 (총액)';
    savingPrincipal.placeholder = '예: 10000000';
    currentProduct = 'deposit';
  });

  btnSavingInstallment.addEventListener('click', () => {
    btnSavingInstallment.classList.add('active');
    btnSavingDeposit.classList.remove('active');
    principalLabel.innerHTML = '<i class="fa-solid fa-won-sign"></i> 월 납입 금액';
    savingPrincipal.placeholder = '예: 500000';
    currentProduct = 'installment';
  });

  savingTax.addEventListener('change', () => {
    if (savingTax.value === 'preferential') {
      prefTaxWrapper.classList.remove('hidden');
    } else {
      prefTaxWrapper.classList.add('hidden');
    }
  });

  btnCalcSavings.addEventListener('click', () => {
    const principal = parseFloat(savingPrincipal.value) || 0;
    let period = parseInt(savingPeriod.value) || 0;
    const periodType = savingPeriodType.value;
    const annualRate = parseFloat(savingRate.value) || 0;
    const method = savingMethod.value; // simple or compound
    const taxType = savingTax.value;

    if (principal <= 0 || period <= 0 || annualRate <= 0) {
      alert('원금, 기간, 이자율을 정확히 입력해 주세요.');
      return;
    }

    // Convert period to months
    const months = periodType === 'year' ? period * 12 : period;
    const years = months / 12;

    let totalPrincipal = 0;
    let pretaxInterest = 0;

    // Calculation Formula
    if (currentProduct === 'deposit') {
      // 1. Regular Deposit (정기예금)
      totalPrincipal = principal;
      const r = annualRate / 100;

      if (method === 'simple') {
        pretaxInterest = principal * r * years;
      } else {
        // Monthly Compound Interest (월복리)
        pretaxInterest = principal * Math.pow(1 + r / 12, months) - principal;
      }
    } else {
      // 2. Installment Savings (정기적금)
      totalPrincipal = principal * months;
      const r = annualRate / 100;

      if (method === 'simple') {
        // Sum of simple interest on monthly deposits
        // Pretax Interest = Monthly payment * (r/12) * [n * (n + 1) / 2]
        pretaxInterest = principal * (r / 12) * (months * (months + 1) / 2);
      } else {
        // Monthly Compound Savings Formula
        // S = P * (1 + r/12) * [(1 + r/12)^n - 1] / (r/12)
        const mr = r / 12;
        const finalSum = principal * (1 + mr) * (Math.pow(1 + mr, months) - 1) / mr;
        pretaxInterest = finalSum - totalPrincipal;
      }
    }

    // Calculate tax rate
    let taxRate = 0.154; // General Tax (15.4%)
    if (taxType === 'free') {
      taxRate = 0;
    } else if (taxType === 'preferential') {
      taxRate = (parseFloat(savingPrefRate.value) || 9.5) / 100;
    }

    const taxAmount = Math.floor(pretaxInterest * taxRate);
    const netInterest = pretaxInterest - taxAmount;
    const finalAmount = totalPrincipal + netInterest;

    // Display Results
    resPrincipal.textContent = formatNumber(totalPrincipal) + ' 원';
    resPretax.textContent = formatNumber(Math.round(pretaxInterest)) + ' 원';
    resTax.textContent = formatNumber(taxAmount) + ' 원';
    resTotal.textContent = formatNumber(Math.round(finalAmount)) + ' 원';
  });

});
