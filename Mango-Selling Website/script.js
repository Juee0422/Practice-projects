 window.addEventListener("scroll", function () {
      const scrollText = document.querySelector(".scroll");

      if (window.scrollY > 50) {
        scrollText.style.opacity = "0";
      } else {
        scrollText.style.opacity = "1";
      }
    });

    function submitOrder(event){
  event.preventDefault();

  document.getElementById("orderModal").style.display = "none";

  const toast = document.getElementById("toast");

  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);

  console.log("Order Placed Successfully");
}

    function openOrderForm(){
  document.getElementById('orderModal').style.display='flex';


function closeOrderForm(){
  document.getElementById('orderModal').style.display='none';
}

function submitOrder(event){
  event.preventDefault();

  document.getElementById('orderModal').style.display='none';

  const toast = document.getElementById('toast');
  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);

  console.log('Order Placed Successfully');
}
    }
window.addEventListener("scroll", function () {
  const scrollText = document.querySelector(".scroll");

  if (window.scrollY > 50) {
    scrollText.style.opacity = "0";
  } else {
    scrollText.style.opacity = "1";
  }
});

function openOrderForm() {
  document.getElementById("orderModal").style.display = "flex";
}

function closeOrderForm() {
  document.getElementById("orderModal").style.display = "none";
}

function submitOrder(event) {
  event.preventDefault();

  document.getElementById("orderModal").style.display = "none";

  const toast = document.getElementById("toast");

  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);

  console.log("Order Placed Successfully");
}